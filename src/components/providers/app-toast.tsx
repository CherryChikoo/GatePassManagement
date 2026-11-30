"use client";

import { useEffect, useRef, useState } from "react";
import { AlertCircle, CheckCircle2, RefreshCw, X } from "lucide-react";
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
  const success = toast.tone === "success";
  const top = toast.place ? toast.place === "top" : error || success;
  return (
    <div
      className={cn(
        "pointer-events-none fixed inset-x-0 z-[310] flex justify-center overflow-hidden px-4",
        top ? "top-0 pt-[max(0.75rem,env(safe-area-inset-top))] sm:pt-5" : "bottom-0 pb-[max(1rem,env(safe-area-inset-bottom))]"
      )}
    >
      <div
        role={error ? "alert" : "status"}
        className={cn(
          "pointer-events-auto flex w-full max-w-md items-center gap-3 overflow-hidden rounded-2xl border bg-white py-2.5 pl-2.5 pr-2.5 shadow-[0_10px_30px_-8px_rgba(16,24,40,0.18),0_2px_6px_rgba(16,24,40,0.06)]",
          top ? "animate-[toastDown_260ms_cubic-bezier(0.22,1,0.36,1)]" : "animate-scale-in",
          error ? "border-red-500/25" : success ? "border-emerald-500/25" : "border-zinc-800/80"
        )}
      >
        {error ? (
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-b from-[#ff6b5e] to-[#d92d20] text-white"><AlertCircle className="h-4 w-4" aria-hidden="true" /></span>
        ) : success ? (
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-b from-[#34d399] to-[#059669] text-white"><CheckCircle2 className="h-4 w-4" aria-hidden="true" /></span>
        ) : (
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-orange-500/10 text-[#d23420]"><RefreshCw className="h-4 w-4" aria-hidden="true" /></span>
        )}
        <p className="min-w-0 flex-1 text-sm font-semibold text-zinc-100">{t(toast.message)}</p>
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
          className={cn(
            "inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full ring-1 ring-inset transition-colors",
            error
              ? "bg-red-50 text-red-600 ring-red-200 hover:bg-red-100"
              : success
                ? "bg-emerald-50 text-emerald-700 ring-emerald-200 hover:bg-emerald-100"
                : "bg-orange-50 text-[#d23420] ring-orange-200 hover:bg-orange-100"
          )}
        >
          <X className="h-4 w-4" strokeWidth={2.5} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
