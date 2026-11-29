"use client";

import { useEffect, useRef, useState } from "react";
import { AlertCircle, RefreshCw, X } from "lucide-react";
import { TOAST_EVENT, type ToastDetail } from "@/lib/toast";
import { useT } from "@/components/providers/language-provider";
import { cn } from "@/lib/utils";

/**
 * The portal's small notice (bottom centre): a card like the others, an optional coral button.
 * Used for "A new version is ready" and for a sign-out that could not finish.
 */
export function AppToast() {
  const t = useT();
  const [toast, setToast] = useState<ToastDetail | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const onToast = (e: Event) => {
      const detail = (e as CustomEvent<ToastDetail>).detail;
      if (timer.current) clearTimeout(timer.current);
      setToast(detail);
      if (detail.durationMs) timer.current = setTimeout(() => setToast(null), detail.durationMs);
    };
    window.addEventListener(TOAST_EVENT, onToast);
    return () => {
      window.removeEventListener(TOAST_EVENT, onToast);
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  if (!toast) return null;
  const error = toast.tone === "error";
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-[310] flex justify-center px-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
      <div
        role={error ? "alert" : "status"}
        className="pointer-events-auto flex w-full max-w-md items-center gap-3 rounded-2xl border border-zinc-800/80 bg-zinc-900 py-2.5 pl-4 pr-2.5 shadow-[0_18px_40px_-18px_rgba(16,24,40,0.45)] animate-scale-in"
      >
        {error ? (
          <AlertCircle className="h-4 w-4 shrink-0 text-[#d23420]" aria-hidden="true" />
        ) : (
          <RefreshCw className="h-4 w-4 shrink-0 text-[#d23420]" aria-hidden="true" />
        )}
        <p className={cn("min-w-0 flex-1 text-sm font-medium", error ? "text-zinc-200" : "text-zinc-300")}>{t(toast.message)}</p>
        {toast.actionLabel && (
          <button
            type="button"
            onClick={() => {
              toast.onAction?.();
              setToast(null);
            }}
            className="inline-flex h-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-b from-[#ff6a55] to-[#d23420] px-4 text-sm font-semibold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_8px_18px_-12px_rgba(210,52,32,0.75)] ring-1 ring-inset ring-white/20 transition-[filter,transform] hover:brightness-[1.06] active:scale-[0.98]"
          >
            {t(toast.actionLabel)}
          </button>
        )}
        <button
          type="button"
          onClick={() => setToast(null)}
          aria-label={t("Dismiss")}
          className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-zinc-500 transition-colors hover:bg-zinc-800 hover:text-zinc-200"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
