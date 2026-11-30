"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Banner } from "@/components/ui/banner";
import { useT } from "@/components/providers/language-provider";

/** Set by the sign-in check (proxy) while the login still has its starting password */
export const STARTING_PASSWORD_COOKIE = "gp_pw_start";
const HIDDEN_KEY = "gp_pw_start_hidden";

/**
 * A reminder on every screen while the person still signs in with the starting
 * password the college gave them: one tap opens the page to choose their own.
 * Read from a cookie (no requests). ✕ hides it for this visit; it comes back on
 * the next sign-in until the password is changed.
 */
export function StartingPasswordAlert() {
  const t = useT();
  const [show, setShow] = useState(false);

  useEffect(() => {
    const flagged = document.cookie.split("; ").some((c) => c === `${STARTING_PASSWORD_COOKIE}=1`);
    let hidden = false;
    try {
      hidden = sessionStorage.getItem(HIDDEN_KEY) === "1";
    } catch {
      // storage blocked: just show it
    }
    setShow(flagged && !hidden);
  }, []);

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
          className="inline-flex h-9 shrink-0 items-center rounded-full bg-gradient-to-b from-[#ff6a55] to-[#d23420] px-4 text-sm font-semibold text-white shadow-[0_6px_14px_-8px_rgba(210,52,32,0.7)]"
        >
          {t("Change password")}
        </Link>
      }
    >
      {t("You are using the starting password. Change it to keep your account safe.")}
    </Banner>
  );
}
