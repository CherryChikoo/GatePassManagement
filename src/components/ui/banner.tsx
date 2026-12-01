"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { AlertCircle, AlertTriangle, CheckCircle2, Info, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { showToast } from "@/lib/toast";
import { useSecurityLook } from "@/lib/ui/security-look";

type Tone = "success" | "error" | "warning" | "info";

const TILE: Record<Tone, string> = {
  success: "bg-gradient-to-b from-[#34d399] to-[#059669] shadow-[0_6px_14px_-8px_rgba(5,150,105,0.7)]",
  error: "bg-gradient-to-b from-[#ff6b5e] to-[#d92d20] shadow-[0_6px_14px_-8px_rgba(217,45,32,0.7)]",
  warning: "bg-gradient-to-b from-[#fbbf24] to-[#d97706] shadow-[0_6px_14px_-8px_rgba(217,119,6,0.7)]",
  info: "bg-gradient-to-b from-[#ff6a55] to-[#d23420] shadow-[0_6px_14px_-8px_rgba(210,52,32,0.7)]",
};
/** The edge and the running-out line take this colour */
const EDGE: Record<Tone, string> = {
  success: "border-emerald-500/25 text-emerald-600",
  error: "border-red-500/25 text-red-600",
  warning: "border-amber-500/30 text-amber-600",
  info: "border-orange-500/25 text-orange-600",
};
const ICON: Record<Tone, typeof CheckCircle2> = { success: CheckCircle2, error: AlertCircle, warning: AlertTriangle, info: Info };

/**
 * The portal's message banner: a white card with a coloured icon tile and the
 * message in clear dark text. It leaves by itself after a few seconds (5 s,
 * errors 7 s — see AutoHideAlerts), with a thin line running out along its
 * bottom; hovering pauses it. A banner with an action (e.g. Try again) stays.
 */
export function Banner({
  tone = "success",
  children,
  onClose,
  action,
  className,
  keep = false,
  float = false,
}: {
  tone?: Tone;
  children: React.ReactNode;
  /** The ✕ (also clears the message in the page's state) */
  onClose?: () => void;
  /** A button to act on it (keeps the banner until used) */
  action?: React.ReactNode;
  className?: string;
  /** A note that must stay on screen (never leaves by itself) */
  keep?: boolean;
  /** Float at the top even inside a form (a saved message; errors stay beside the fields) */
  float?: boolean;
}) {
  const Icon = ICON[tone];
  const security = useSecurityLook();
  const toastId = `banner-${useId()}`;
  // Every login except Security: a saved / failed message floats at the top of the screen (AppToast)
  // instead of sitting in the page. Not when it has an action, must stay, or sits inside a pop-up / form
  // (there it belongs next to the fields) — decided once the banner is on the page.
  const canFloat = !security && !keep && !action && (tone === "success" || tone === "error");
  const [floating, setFloating] = useState(false);
  const probe = useRef<HTMLSpanElement>(null);
  const lastText = useRef("");
  const useToast = canFloat && floating;
  // Once it has left by itself, the page forgets the message too (so the same message can show again)
  const ref = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const mo = new MutationObserver(() => {
      if (el.classList.contains("alert-gone")) closeRef.current?.();
    });
    mo.observe(el, { attributes: true, attributeFilter: ["class"] });
    return () => mo.disconnect();
  }, []);
  // Before the first paint: is this banner somewhere that may float?
  useLayoutEffect(() => {
    if (!canFloat) return;
    const el = ref.current;
    if (el && (float || !el.closest("form, [role=dialog], [role=alertdialog], [data-keep], .fixed"))) setFloating(true);
  }, [canFloat, float]);
  // Floating: the rendered words go to the notice, then the page forgets the message
  useEffect(() => {
    if (!useToast) return;
    const text = (probe.current?.textContent ?? "").trim();
    if (!text || text === lastText.current) return;
    lastText.current = text;
    showToast({ id: toastId, message: text, tone: tone === "error" ? "error" : "success", place: "top", durationMs: tone === "error" ? 7000 : 5000 });
    closeRef.current?.();
  });
  if (useToast)
    return (
      <span ref={probe} hidden>
        {children}
      </span>
    );
  return (
    <div
      ref={ref}
      role={tone === "error" ? "alert" : "status"}
      data-keep={keep ? "" : undefined}
      className={cn(
        // Icon · words · ✕ — with an action, phones put it on its own line under the words (nothing squeezed)
        "grid items-center gap-x-3.5 gap-y-2.5 rounded-2xl border bg-white px-3 py-3 shadow-[0_12px_28px_-20px_rgba(16,24,40,0.35)] animate-in fade-in-0 slide-in-from-top-1 duration-200",
        onClose ? (action ? "grid-cols-[auto_1fr_auto] sm:grid-cols-[auto_1fr_auto_auto]" : "grid-cols-[auto_1fr_auto]") : action ? "grid-cols-[auto_1fr] sm:grid-cols-[auto_1fr_auto]" : "grid-cols-[auto_1fr]",
        EDGE[tone],
        className
      )}
    >
      <span className={cn("row-start-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white", TILE[tone])}>
        <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
      </span>
      <span className="row-start-1 min-w-0 break-words text-[15px] font-semibold leading-relaxed text-zinc-100">{children}</span>
      {action && <span className="col-span-3 row-start-2 flex sm:col-span-1 sm:col-start-3 sm:row-start-1">{action}</span>}
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          aria-label="Dismiss"
          className="row-start-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-zinc-400 transition-colors hover:bg-zinc-950 hover:text-zinc-200"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
