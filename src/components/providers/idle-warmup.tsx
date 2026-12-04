"use client";

import { useEffect } from "react";

/** Quiet this long: the server instance may be asleep and the database connection is reset (see lib/db/prisma) */
const QUIET_MS = 90_000;
/** Pages that never need it (signed-out screens; students have one live screen) */
const SKIP = /^\/(login|gate-login|set-password|forgot-password|student|v)(\/|$)/;

/**
 * After the portal sits quiet for a while (left open, phone locked, another tab), the first section
 * opened used to wait while the server woke up and reconnected to the database. Now the moment the
 * person is back (tab shown again, mouse moved, screen touched, a key pressed) one tiny request wakes
 * both, so by the time a section is tapped it opens at normal speed.
 * Cost: at most one small request per return after 90 s quiet — no timers, no polling.
 */
export function IdleWarmup() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    let last = Date.now();
    let warming = false;

    const wake = () => {
      const now = Date.now();
      const quiet = now - last;
      last = now;
      if (quiet < QUIET_MS || warming || document.visibilityState !== "visible") return;
      if (SKIP.test(window.location.pathname)) return;
      warming = true;
      fetch("/api/health", { cache: "no-store", keepalive: true })
        .catch(() => {})
        .finally(() => {
          warming = false;
        });
    };
    const onVisibility = () => {
      if (document.visibilityState === "visible") wake();
    };

    const opts = { passive: true, capture: true } as const;
    const events = ["pointermove", "pointerdown", "keydown", "wheel", "touchstart", "focus"] as const;
    for (const e of events) window.addEventListener(e, wake, opts);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      for (const e of events) window.removeEventListener(e, wake, opts);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  return null;
}
