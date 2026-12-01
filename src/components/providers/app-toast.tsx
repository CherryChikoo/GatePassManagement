"use client";

import { useEffect, useRef, useState } from "react";
import { AlertCircle, CheckCircle2, RefreshCw, X } from "lucide-react";
import { TOAST_EVENT, type ToastDetail } from "@/lib/toast";
import { useT } from "@/components/providers/language-provider";
import { cn } from "@/lib/utils";

/** How long a notice takes to slide away (✕, timer, swipe) */
const LEAVE_MS = 320;
/** A swipe this far (px) left or right sends the notice away */
const SWIPE_AWAY = 70;

const LOOK = {
  success: { card: "border-emerald-300/80 bg-emerald-50", tile: "bg-gradient-to-b from-[#34d399] to-[#059669]", Icon: CheckCircle2 },
  error: { card: "border-red-300/80 bg-red-50", tile: "bg-gradient-to-b from-[#ff6b5e] to-[#d92d20]", Icon: AlertCircle },
  info: { card: "border-orange-300/70 bg-white", tile: "bg-gradient-to-b from-[#ff6a55] to-[#d23420]", Icon: RefreshCw },
} as const;

/**
 * The portal's notice. Saved / failed: at the top, tinted green or red so it stands out from the
 * white page; "A new version is ready": at the bottom. It leaves by itself (its own clock — no
 * running line), with ✕, or with a swipe left / right, always sliding away smoothly.
 */
export function AppToast() {
  const t = useT();
  const [toast, setToast] = useState<ToastDetail | null>(null);
  const [leaving, setLeaving] = useState<"up" | "left" | "right" | null>(null);
  const [dx, setDx] = useState(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const leaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const drag = useRef<{ x: number; y: number; id: number; sideways: boolean | null } | null>(null);

  const clearTimers = () => {
    if (timer.current) clearTimeout(timer.current);
    if (leaveTimer.current) clearTimeout(leaveTimer.current);
  };

  const dismiss = (way: "up" | "left" | "right" = "up") => {
    if (timer.current) clearTimeout(timer.current);
    setLeaving(way);
    leaveTimer.current = setTimeout(() => {
      setToast(null);
      setLeaving(null);
      setDx(0);
    }, LEAVE_MS);
  };

  useEffect(() => {
    const onToast = (e: Event) => {
      const detail = (e as CustomEvent<ToastDetail>).detail;
      clearTimers();
      setLeaving(null);
      setDx(0);
      setToast(detail);
      if (detail.durationMs) timer.current = setTimeout(() => dismiss(), detail.durationMs);
    };
    window.addEventListener(TOAST_EVENT, onToast);
    return () => {
      window.removeEventListener(TOAST_EVENT, onToast);
      clearTimers();
    };
  }, []);

  if (!toast) return null;
  const tone = toast.tone === "error" ? "error" : toast.tone === "success" ? "success" : "info";
  const look = LOOK[tone];
  const top = toast.place ? toast.place === "top" : tone !== "info";

  const onPointerDown = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest("button")) return;
    drag.current = { x: e.clientX, y: e.clientY, id: e.pointerId, sideways: null };
    // Held: its clock stops until let go
    if (timer.current) clearTimeout(timer.current);
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const mx = e.clientX - d.x;
    const my = e.clientY - d.y;
    if (d.sideways === null && (Math.abs(mx) > 6 || Math.abs(my) > 6)) {
      d.sideways = Math.abs(mx) > Math.abs(my);
      if (d.sideways) (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    }
    if (d.sideways) setDx(mx);
  };
  const onPointerEnd = () => {
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    if (Math.abs(dx) > SWIPE_AWAY) return dismiss(dx < 0 ? "left" : "right");
    setDx(0);
    if (toast.durationMs) timer.current = setTimeout(() => dismiss(), 2500);
  };

  const moving = dx !== 0 && !leaving;
  const transform =
    leaving === "left"
      ? "translateX(-120%)"
      : leaving === "right"
        ? "translateX(120%)"
        : leaving === "up"
          ? undefined
          : dx
            ? `translateX(${dx}px) rotate(${dx / 40}deg)`
            : undefined;

  return (
    <div
      className={cn(
        "pointer-events-none fixed inset-x-0 z-[310] flex justify-center overflow-hidden px-4",
        top ? "top-0 pt-[max(0.75rem,env(safe-area-inset-top))] sm:pt-5" : "bottom-0 pb-[max(1rem,env(safe-area-inset-bottom))]"
      )}
    >
      <div
        role={tone === "error" ? "alert" : "status"}
        // Its own clock: the page's banner timer (and its running line) leaves it alone
        data-keep=""
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
        style={{
          transform,
          opacity: leaving === "left" || leaving === "right" ? 0 : moving ? Math.max(0.25, 1 - Math.abs(dx) / 260) : undefined,
          transition: moving ? "none" : `transform ${LEAVE_MS}ms cubic-bezier(0.4,0,0.2,1), opacity ${LEAVE_MS}ms ease-out`,
          touchAction: "pan-y",
        }}
        className={cn(
          "pointer-events-auto flex w-full max-w-md cursor-grab select-none items-center gap-3.5 rounded-2xl border px-3.5 py-3 shadow-[0_14px_34px_-10px_rgba(16,24,40,0.28),0_3px_8px_rgba(16,24,40,0.08)] active:cursor-grabbing",
          // In: slides down; away (✕ or its time is up): slides up and fades, smoothly
          leaving === "up"
            ? top
              ? "animate-[toastUp_320ms_cubic-bezier(0.4,0,0.2,1)_forwards]"
              : "animate-[toastSink_320ms_cubic-bezier(0.4,0,0.2,1)_forwards]"
            : top
              ? "animate-[toastDown_260ms_cubic-bezier(0.22,1,0.36,1)]"
              : "animate-scale-in",
          look.card
        )}
      >
        <span className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white shadow-[0_6px_14px_-8px_rgba(16,24,40,0.5)]", look.tile)}>
          <look.Icon className="h-5 w-5" aria-hidden="true" />
        </span>
        <p className="min-w-0 flex-1 py-0.5 text-[15px] font-semibold leading-relaxed tracking-[0.005em] text-zinc-100">{t(toast.message)}</p>
        {toast.actionLabel && (
          <button
            type="button"
            onClick={() => {
              toast.onAction?.();
              dismiss();
            }}
            className="inline-flex h-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-b from-[#ff6a55] to-[#d23420] px-4 text-sm font-semibold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_8px_18px_-12px_rgba(210,52,32,0.75)] ring-1 ring-inset ring-white/20 transition-[filter,transform] hover:brightness-[1.06] active:scale-[0.98]"
          >
            {t(toast.actionLabel)}
          </button>
        )}
        <button
          type="button"
          onClick={() => dismiss()}
          aria-label={t("Dismiss")}
          className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/80 text-zinc-500 ring-1 ring-inset ring-zinc-800 transition-colors hover:bg-white hover:text-zinc-100 active:scale-95"
        >
          <X className="h-4 w-4" strokeWidth={2.25} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
