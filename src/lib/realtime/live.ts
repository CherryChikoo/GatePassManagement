"use client";

/**
 * Live updates (browser side).
 *
 * One Supabase Realtime connection per tab, carrying the private channels that
 * the open screens need:
 * - "gatepass-live": gate staff screens (registers, visitors, attendance…)
 * - "user:<id>": this user's own pass changes (approved, scanned…)
 *
 * A channel is joined only while a screen listening to it is showing, and
 * everything is closed when the tab has been in the background for a minute
 * (Supabase's free plan allows 200 connections at once); coming back
 * reconnects and refreshes once, in case something changed meanwhile.
 *
 * The server sends topic names only (see src/lib/realtime/notify.ts); each
 * screen reloads its own data when one of its topics arrives.
 */
import { useEffect, useRef, useState } from "react";
import { createClient, type RealtimeChannel, type SupabaseClient } from "@supabase/supabase-js";
import { LIVE_CHANNEL, LIVE_EVENT, personalTopic, SIGN_OUT_TOPIC, SIGN_OUT_KEEP_PREFIX } from "./topics";
import { timeoutSignal } from "@/lib/timeout-signal";
import { isLoggingOut, isLoginEnded, signOutNow } from "@/lib/signed-out";

type Listener = (topics: string[]) => void;

type Chan = {
  listeners: Set<Listener>;
  /** Told whether the channel is currently connected (screens poll less while it is) */
  statusListeners: Set<(live: boolean) => void>;
  channel: RealtimeChannel | null;
  connecting: boolean;
  live: boolean;
  /** Kept for older callers; live updates are now always retried (never switched off for the session) */
  refused: boolean;
  /** Failed tries in a row (for the retry delay); a missed-change refresh is due when it next joins */
  failures: number;
  /** The next retry, while one is waiting */
  retryTimer: ReturnType<typeof setTimeout> | null;
  /** Closed while the tab was hidden: refresh once when it comes back */
  dropped: boolean;
};

const HIDDEN_DISCONNECT_MS = 60_000;

const chans = new Map<string, Chan>();
let client: SupabaseClient | null = null;
let hiddenTimer: ReturnType<typeof setTimeout> | null = null;
let signedOut = false;
/** When the screen was hidden (0 while visible) */
let hiddenAt = 0;
type Session = { token: string; expiresAt: number; userId: string; sessionId: string | null };
let session: Session | null = null;
let sessionRequest: Promise<Session | null> | null = null;

/** The session_id claim of an access token (which device login this is) */
function sessionIdOf(token: string): string | null {
  try {
    const part = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    const id = JSON.parse(atob(part))?.session_id;
    return typeof id === "string" ? id : null;
  } catch {
    return null;
  }
}

/**
 * Remote sign-out ("Sign out of all devices" by Admin, or "all other devices" in Settings):
 * this device signs itself out at once. A "keep" ping carries the session that stays.
 */
function handleSignOutPing(topics: string[]): boolean {
  const keep = topics.find((t) => t.startsWith(SIGN_OUT_KEEP_PREFIX));
  const all = topics.includes(SIGN_OUT_TOPIC);
  if (!all && !keep) return false;
  // Not sure which session this is: leave it (the server cuts off the other devices' logins anyway)
  if (!all && keep && (!session?.sessionId || keep.slice(SIGN_OUT_KEEP_PREFIX.length) === session.sessionId)) return true;
  void signOutNow("ended");
  return true;
}

/** Access token + user id from the server (the browser never refreshes tokens itself). */
function getSession(): Promise<Session | null> {
  if (session && session.expiresAt - Date.now() > 2 * 60_000) return Promise.resolve(session);
  // Signing out: no request that could renew the login
  if (isLoggingOut() || isLoginEnded()) return Promise.resolve(null);
  sessionRequest ??= fetch("/api/realtime/token", { credentials: "include", cache: "no-store", signal: timeoutSignal(10_000) })
    .then(async (res): Promise<Session | null> => {
      if (!res.ok) {
        // 401 is often a login renewed a moment ago: retried like any other failure (with the slow backoff)
        return null;
      }
      const body = await res.json();
      if (Number(body.expiresAt) && Number(body.expiresAt) < Date.now() + 30_000) return null;
      session = {
        token: String(body.token),
        expiresAt: Number(body.expiresAt) || Date.now() + 30 * 60_000,
        userId: String(body.userId),
        sessionId: sessionIdOf(String(body.token)),
      };
      return session;
    })
    .catch(() => null)
    .finally(() => {
      sessionRequest = null;
    });
  return sessionRequest;
}

const getToken = async () => (await getSession())?.token ?? null;

/** Browser caches told of every gate change, whichever screen is open (see onGatePing) */
const gatePingHooks = new Set<Listener>();

/**
 * Caches (gate-cache, entry-list-cache) register here to hear every change on
 * the gate channel, so data cached by a screen that is closed now is fetched
 * again when it opens, and only then.
 */
export function onGatePing(hook: Listener): () => void {
  gatePingHooks.add(hook);
  return () => gatePingHooks.delete(hook);
}

function emit(c: Chan, topics: string[]) {
  // Caches first, so screens reloading on this ping don't get the old copy
  if (chans.get(LIVE_CHANNEL) === c) for (const h of gatePingHooks) h(topics);
  for (const l of c.listeners) l(topics);
}

/** When the gate channel last connected (null while it is not): data loaded since then would have been told of changes */
let gateLiveSince: number | null = null;

/** See gateLiveSince; used by src/lib/gate-cache.ts to skip needless refetches. */
export function liveSince(): number | null {
  return gateLiveSince;
}

const RETRY_DELAYS_MS = [2_000, 5_000, 15_000, 30_000];
function scheduleRetry(name: string) {
  const c = chans.get(name);
  if (!c || c.retryTimer || signedOut || !c.listeners.size) return;
  const delay = RETRY_DELAYS_MS[c.failures] ?? 60_000;
  c.failures++;
  c.retryTimer = setTimeout(() => {
    c.retryTimer = null;
    void connect(name);
  }, delay);
}

function setLive(c: Chan, live: boolean) {
  if (c.live === live) return;
  c.live = live;
  if (chans.get(LIVE_CHANNEL) === c) gateLiveSince = live ? Date.now() : null;
  for (const s of c.statusListeners) s(live);
}

async function connect(name: string) {
  const c = chans.get(name);
  if (!c || c.channel || c.connecting || c.refused || signedOut || !c.listeners.size) return;
  if (typeof document !== "undefined" && document.visibilityState !== "visible") return;
  c.connecting = true;
  try {
    // No pass yet (e.g. the server was waking up): try again shortly instead of staying off
    if (!(await getToken())) {
      scheduleRetry(name);
      return;
    }
    client ??= createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
      // Realtime only: the token comes from our server, never from browser storage
      accessToken: getToken as () => Promise<string>,
    });
    // Load the token through the callback (not a fixed value), so it is renewed later
    try {
      await client.realtime.setAuth();
    } catch {
      scheduleRetry(name);
      return;
    }
    if (c.channel || !c.listeners.size || chans.get(name) !== c) return;
    let joined = false;
    const joinStartedAt = Date.now();
    const ch = client.channel(name, { config: { private: true } });
    c.channel = ch;
    ch.on("broadcast", { event: LIVE_EVENT }, (msg) => {
      const raw = (msg.payload as { topics?: unknown })?.topics;
      const topics = Array.isArray(raw) ? raw.filter((t): t is string => typeof t === "string") : [];
      if (topics.length) emit(c, topics);
    }).subscribe((status) => {
      if (c.channel !== ch) return;
      if (status === "SUBSCRIBED") {
        // Joined again after a drop or after failed tries: changes may have been missed meanwhile
        if (joined || c.failures > 0 || Date.now() - joinStartedAt > 2_000) emit(c, ["*"]);
        joined = true;
        c.failures = 0;
        setLive(c, true);
      } else {
        setLive(c, false);
        // Error / timed out / closed by the server: drop this try and join again shortly (never give up)
        if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") {
          disconnect(c);
          scheduleRetry(name);
        }
      }
    });
  } finally {
    c.connecting = false;
  }
}

function disconnect(c: Chan) {
  const ch = c.channel;
  c.channel = null;
  setLive(c, false);
  if (ch && client) void client.removeChannel(ch);
}

function onVisibility() {
  if (document.visibilityState === "visible") {
    const away = hiddenAt ? Date.now() - hiddenAt : 0;
    hiddenAt = 0;
    if (away > 10_000) for (const c of chans.values()) if (c.channel && c.live) emit(c, ["*"]);
    if (hiddenTimer) {
      clearTimeout(hiddenTimer);
      hiddenTimer = null;
    }
    for (const [name, c] of chans) {
      if (c.channel || c.refused || !c.listeners.size) continue;
      void connect(name);
      if (c.dropped) {
        c.dropped = false;
        emit(c, ["*"]);
      }
    }
  } else if ((hiddenAt ||= Date.now()) && !hiddenTimer && [...chans.values()].some((c) => c.channel)) {
    hiddenTimer = setTimeout(() => {
      hiddenTimer = null;
      for (const c of chans.values()) {
        if (!c.channel) continue;
        disconnect(c);
        c.dropped = true;
      }
    }, HIDDEN_DISCONNECT_MS);
  }
}

function listen(name: string, listener: Listener, onStatus?: (live: boolean) => void) {
  let c = chans.get(name);
  if (!c) {
    c = { listeners: new Set(), statusListeners: new Set(), channel: null, connecting: false, live: false, refused: false, dropped: false, failures: 0, retryTimer: null };
    chans.set(name, c);
  }
  if (chans.size === 1 && !c.listeners.size && typeof document !== "undefined") {
    document.addEventListener("visibilitychange", onVisibility);
  }
  const chan = c;
  chan.listeners.add(listener);
  if (onStatus) {
    chan.statusListeners.add(onStatus);
    onStatus(chan.live);
  }
  void connect(name);
  return () => {
    chan.listeners.delete(listener);
    if (onStatus) chan.statusListeners.delete(onStatus);
    if (chan.listeners.size) return;
    disconnect(chan);
    chans.delete(name);
    if (!chans.size && typeof document !== "undefined") document.removeEventListener("visibilitychange", onVisibility);
  };
}

/** Topic matching: "reg:" (ending in a colon) matches every "reg:<KEY>"; "*" = reconnected. */
function matcher(wanted: string[]) {
  return (t: string) => t === "*" || wanted.some((w) => (w.endsWith(":") ? t.startsWith(w) : t === w));
}

/** Debounces bursts of pings into one call with every changed topic. */
function batcher(onFire: (topics: string[]) => void, ms: number) {
  let timer: ReturnType<typeof setTimeout> | null = null;
  const pending = new Set<string>();
  return {
    push(topics: string[]) {
      topics.forEach((t) => pending.add(t));
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        timer = null;
        const list = [...pending];
        pending.clear();
        onFire(list);
      }, ms);
    },
    cancel() {
      if (timer) clearTimeout(timer);
    },
  };
}

/**
 * Gate screens: calls `onChange` with the changed topics when the server
 * reports a change in one of `topics`, or with ["*"] after a reconnect.
 * Pings close together cause one call.
 */
export function useLiveTopics(topics: string[], onChange: (changed: string[]) => void, enabled = true) {
  const cb = useRef(onChange);
  useEffect(() => {
    cb.current = onChange;
  });
  const key = topics.join("|");
  useEffect(() => {
    if (!enabled || !key) return;
    const matches = matcher(key.split("|"));
    // Short: a burst of pings (several saves at once) still causes one reload, without a felt delay
    const batch = batcher((list) => cb.current(list), 250);
    const remove = listen(LIVE_CHANNEL, (changed) => {
      const hit = changed.filter(matches);
      if (hit.length) batch.push(hit);
    });
    return () => {
      batch.cancel();
      remove();
    };
  }, [key, enabled]);
}

/**
 * The signed-in user's own changes (e.g. "pass:<id>" when their pass is
 * approved or scanned). Returns whether the live connection is up, so the
 * screen can check less often while it is.
 */
export function useOwnLive(onChange: (changed: string[]) => void, enabled = true): boolean {
  const cb = useRef(onChange);
  useEffect(() => {
    cb.current = onChange;
  });
  const [live, setLive] = useState(false);
  useEffect(() => {
    if (!enabled) return;
    let remove: (() => void) | null = null;
    let cancelled = false;
    let attaching = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let tries = 0;
    // The first token request can fail (401 while the login renews, 503, timeout): try again
    // after 2, 5, 15, then every 30 s, and at once when the tab returns or the network is back
    const attach = async () => {
      if (cancelled || remove || attaching || isLoggingOut() || isLoginEnded()) return;
      attaching = true;
      let s: Session | null = null;
      try {
        s = await getSession();
      } finally {
        attaching = false;
      }
      if (cancelled || remove) return;
      if (!s?.userId) {
        if (!isLoginEnded()) scheduleAttach();
        return;
      }
      tries = 0;
      remove = listen(personalTopic(s.userId), (changed) => { if (!handleSignOutPing(changed)) cb.current(changed); }, setLive);
    };
    const scheduleAttach = () => {
      if (timer || cancelled || remove) return;
      const delay = RETRY_DELAYS_MS[Math.min(tries, RETRY_DELAYS_MS.length - 1)];
      tries++;
      timer = setTimeout(() => {
        timer = null;
        // Hidden tab: waits for it to come back (kick below)
        if (document.visibilityState === "visible") void attach();
      }, delay);
    };
    const kick = () => {
      if (remove || cancelled || document.visibilityState !== "visible") return;
      if (timer) {
        clearTimeout(timer);
        timer = null;
      }
      void attach();
    };
    void attach();
    document.addEventListener("visibilitychange", kick);
    window.addEventListener("online", kick);
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
      document.removeEventListener("visibilitychange", kick);
      window.removeEventListener("online", kick);
      remove?.();
      setLive(false);
    };
  }, [enabled]);
  return enabled && live;
}
