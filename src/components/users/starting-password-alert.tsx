"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { KeyRound, X } from "lucide-react";
import { Banner } from "@/components/ui/banner";
import { useT } from "@/components/providers/language-provider";

/** Set by the sign-in check (proxy) while the login still has its starting password */
export const STARTING_PASSWORD_COOKIE = "gp_pw_start";
const HIDDEN_KEY = "gp_pw_start_hidden";
/** Set by the password page just before it opens the home screen */
export const SAVED_KEY = "gp_pw_saved";

/**
 * A reminder on every screen while the person still signs in with the starting
 * password the college gave them: one tap opens the page to choose their own.
 * Read from a cookie (no requests). ✕ hides it for this visit; it comes back on
 * the next sign-in until the password is changed.
 */
export function StartingPasswordAlert() {
  const t = useT();
  const [show, setShow] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    const flagged = document.cookie.split("; ").some((c) => c === `${STARTING_PASSWORD_COOKIE}=1`);
    let hidden = false;
    try {
      hidden = sessionStorage.getItem(HIDDEN_KEY) === "1";
    } catch {
      // storage blocked: just show it
    }
    let saved = false;
    try {
      saved = sessionStorage.getItem(SAVED_KEY) === "1";
      if (saved) sessionStorage.removeItem(SAVED_KEY);
    } catch {
      // ignore
    }
    setDone(saved);
    setShow(flagged && !hidden && !saved);
    const changed = () => setShow(false);
    window.addEventListener("gp-password-changed", changed);
    return () => window.removeEventListener("gp-password-changed", changed);
  }, []);

  if (done)
    return (
      <Banner tone="success" float onClose={() => setDone(false)}>
        {t("Password changed")}
      </Banner>
    );
  if (!show) return null;
  const hide = () => {
    try {
      sessionStorage.setItem(HIDDEN_KEY, "1");
    } catch {
      // ignore
    }
    setShow(false);
  };
  // A small calm-blue strip on one line: short words, a small Change button, ✕
  return (
    <div
      role="status"
      data-keep
      className="mb-4 flex items-center gap-2.5 rounded-2xl border border-sky-500/25 bg-sky-50 py-2 pl-2.5 pr-1.5 animate-in fade-in-0 slide-in-from-top-1 duration-200"
    >
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-b from-[#38bdf8] to-[#0284c7] text-white shadow-[0_4px_10px_-6px_rgba(2,132,199,0.7)]">
        <KeyRound className="h-4 w-4" aria-hidden="true" />
      </span>
      <p className="min-w-0 flex-1 truncate text-sm font-semibold text-sky-950">{t("Change your starting password")}</p>
      <Link
        href="/set-password"
        className="inline-flex h-8 shrink-0 items-center rounded-full bg-sky-600 px-3.5 text-xs font-semibold text-white transition-colors hover:bg-sky-700"
      >
        {t("Change")}
      </Link>
      <button
        type="button"
        onClick={hide}
        aria-label={t("Dismiss")}
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sky-700/70 transition-colors hover:bg-sky-100 hover:text-sky-900"
      >
        <X className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );
}
