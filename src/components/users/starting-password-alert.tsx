"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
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
      <Banner tone="success" onClose={() => setDone(false)} className="mb-5">
        {t("Your password is changed. Use the new one next time you sign in.")}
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
  return (
    <Banner
      tone="warning"
      keep
      onClose={hide}
      className="mb-5"
      action={
        <Link
          href="/set-password"
          className="inline-flex h-10 shrink-0 items-center rounded-full bg-gradient-to-b from-[#fbbf24] to-[#d97706] px-5 text-sm font-semibold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_6px_14px_-8px_rgba(217,119,6,0.75)] transition-[filter] hover:brightness-105"
        >
          {t("Change password")}
        </Link>
      }
    >
      {t("You are using the starting password. Change it to keep your account safe.")}
    </Banner>
  );
}
