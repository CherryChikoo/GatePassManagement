"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Home, Loader2, LogOut } from "lucide-react";
import { logoutAndClear } from "@/stores/app-store";
import { logoutAction } from "@/server/actions/auth";
import { SigningOutOverlay } from "@/components/ui/signing-out-overlay";
import { cn } from "@/lib/utils";

const R = 26;
const C = 2 * Math.PI * R;

/**
 * Access denied: a countdown ring, then the person is signed out by itself
 * (or, for Security — who stay signed in — taken back to their own home).
 * The button does it at once.
 */
export function AutoLeave({ mode, home, seconds = 5 }: { mode: "signout" | "home"; home: string; seconds?: number }) {
  const router = useRouter();
  const [left, setLeft] = useState(seconds);
  const [leaving, setLeaving] = useState(false);
  const done = useRef(false);

  const leave = async () => {
    if (done.current) return;
    done.current = true;
    setLeaving(true);
    if (mode === "home") {
      router.replace(home);
      return;
    }
    try {
      await logoutAndClear(logoutAction);
    } catch {
      // A failed sign-out: let them press the button again
      done.current = false;
      setLeaving(false);
    }
  };
  const leaveRef = useRef(leave);
  useEffect(() => {
    leaveRef.current = leave;
  });

  useEffect(() => {
    const id = setInterval(() => {
      setLeft((n) => {
        if (n <= 1) {
          clearInterval(id);
          void leaveRef.current();
          return 0;
        }
        return n - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, []);

  const Icon = mode === "home" ? Home : LogOut;
  return (
    <div className="space-y-5">
      {/* The countdown */}
      <div className="flex flex-col items-center gap-2" role="timer" aria-live="polite">
        <span className="relative flex h-16 w-16 items-center justify-center">
          <svg viewBox="0 0 64 64" className="absolute inset-0 -rotate-90" aria-hidden="true">
            <circle cx="32" cy="32" r={R} fill="none" strokeWidth="5" className="stroke-zinc-800" />
            <circle
              cx="32"
              cy="32"
              r={R}
              fill="none"
              strokeWidth="5"
              strokeLinecap="round"
              stroke="#e8492e"
              strokeDasharray={C}
              strokeDashoffset={C * (1 - left / seconds)}
              className="transition-[stroke-dashoffset] duration-1000 ease-linear"
            />
          </svg>
          <span className="text-2xl font-semibold tabular-nums text-zinc-100">{left}</span>
        </span>
        <p className="text-sm font-medium text-zinc-400">
          {mode === "home" ? `Going back to your home in ${left} s` : `Signing you out in ${left} s`}
        </p>
      </div>
      <button
        type="button"
        disabled={leaving}
        aria-busy={leaving}
        onClick={() => void leave()}
        className={cn(
          "inline-flex h-12 w-full items-center justify-center gap-2 rounded-full px-5 text-[15px] font-semibold text-white transition-[filter,transform] active:scale-[0.98] disabled:opacity-70",
          "bg-gradient-to-b from-[#ff6a55] to-[#d23420] shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_10px_20px_-12px_rgba(210,52,32,0.7)] hover:brightness-105"
        )}
      >
        {leaving ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Icon className="h-4 w-4" aria-hidden="true" />}
        {mode === "home" ? "Go to my home now" : leaving ? "Signing out…" : "Sign out now"}
      </button>
      {leaving && mode === "signout" && <SigningOutOverlay />}
    </div>
  );
}
