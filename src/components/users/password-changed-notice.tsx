"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { KeyRound, X } from "lucide-react";
import { useT } from "@/components/providers/language-provider";

const COOKIE = "gp_pw_notice";

type Notice = { role?: string; at?: string };

/** Who changed it, by authority only (never a person's name) */
function authority(role: string | undefined): string {
  if (role === "Administrator" || role === "ADMIN") return "the Administrator";
  if (role === "HOD" || role === "FACULTY_ADMIN") return "your HOD";
  if (role === "Warden" || role === "WARDEN") return "your Warden";
  return "the college";
}

/**
 * One-time notice after sign-in when the Administrator / HOD / Warden changed this user's
 * password. Read from a cookie set by the sign-in (no requests). Says only which authority
 * changed it and when — no names. Dismissing it clears the cookie.
 */
export function PasswordChangedNotice() {
  const t = useT();
  const [notice, setNotice] = useState<Notice | null>(null);

  useEffect(() => {
    const raw = document.cookie.split("; ").find((c) => c.startsWith(`${COOKIE}=`));
    if (!raw) return;
    try {
      setNotice(JSON.parse(decodeURIComponent(raw.slice(COOKIE.length + 1))));
    } catch {
      document.cookie = `${COOKIE}=; path=/; max-age=0`;
    }
  }, []);

  if (!notice) return null;

  const dismiss = () => {
    document.cookie = `${COOKIE}=; path=/; max-age=0`;
    setNotice(null);
  };
  const when = notice.at
    ? new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" }).format(new Date(notice.at))
    : null;

  return (
    <div
      role="status"
      data-keep
      className="mb-5 grid grid-cols-[auto_1fr_auto] items-center gap-x-3.5 gap-y-2.5 rounded-2xl border border-orange-500/20 bg-white px-3.5 py-3 shadow-[0_12px_28px_-20px_rgba(16,24,40,0.35)] animate-in fade-in-0 slide-in-from-top-1 duration-200 sm:grid-cols-[auto_1fr_auto_auto]"
    >
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-b from-[#ff6a55] to-[#d23420] text-white shadow-[0_6px_14px_-8px_rgba(210,52,32,0.7)]">
        <KeyRound className="h-[18px] w-[18px]" aria-hidden="true" />
      </span>
      <p className="min-w-0 text-[15px] leading-snug text-zinc-100">
        <span className="font-semibold">{t("Your password was changed")}</span>
        <span className="text-zinc-300">
          {" · "}
          {t("by {who}", { who: t(authority(notice.role)) })}
          {when ? ` · ${when}` : ""}
        </span>
      </p>
      <Link
        href="/settings"
        onClick={dismiss}
        className="col-start-2 row-start-2 inline-flex h-10 items-center justify-center whitespace-nowrap rounded-full bg-gradient-to-b from-[#ff6a55] to-[#d23420] px-5 text-sm font-semibold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_6px_14px_-8px_rgba(210,52,32,0.7)] transition-[filter] hover:brightness-105 sm:col-start-3 sm:row-start-1"
      >
        {t("Set my own password")}
      </Link>
      <button
        type="button"
        onClick={dismiss}
        aria-label={t("Dismiss")}
        className="row-start-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-zinc-400 transition-colors hover:bg-zinc-950 hover:text-zinc-200"
      >
        <X className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );
}
