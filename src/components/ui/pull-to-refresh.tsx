"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import { usePathname } from "next/navigation";
import { ArrowDown, Loader2 } from "lucide-react";
import { useT } from "@/components/providers/language-provider";

/**
 * Pull down to reload, for the portal's own scrolling area.
 *
 * The page scrolls inside a box of its own (overscroll-contain), so Chrome's
 * built-in pull-to-refresh never starts. Here: only on touch screens, only
 * when that box has been resting at the very top, a long firm pull (160 px) shows a
 * small pill and letting go reloads the page. It stays out of the way of
 * horizontal swipes, inner lists that scroll, open pop-ups, form fields, text
 * selection and the camera. Listeners are passive (they never block scrolling).
 */
/** A deliberate, long pull (finger travel) — a normal swipe never reloads */
const TRIGGER_PX = 160;
/** The page must have been resting at the top this long before the pull starts (not a scroll that just reached it) */
const REST_MS = 450;
const MAX_SHOW_PX = 72;
/** Pages that must never be reloaded by a pull (the camera is on) */
const SKIP_PATHS = ["/security/scan"];

type Phase = "idle" | "pulling" | "ready" | "refreshing";

/** Is the touch on something that has its own touch behaviour (or its own scrolling)? */
function blocked(target: EventTarget | null, root: HTMLElement): boolean {
  if (!(target instanceof Element)) return true;
  if (target.closest("input, textarea, select, video, canvas, iframe, [contenteditable='true'], [data-no-pull]")) return true;
  if (document.querySelector("[role='dialog'][aria-modal='true'], [role='alertdialog']")) return true;
  const sel = window.getSelection();
  if (sel && !sel.isCollapsed) return true;
  for (let el: Element | null = target; el && el !== root; el = el.parentElement) {
    const cs = getComputedStyle(el);
    if (cs.position === "fixed") return true;
    const scrollsY = /(auto|scroll)/.test(cs.overflowY) && el.scrollHeight > el.clientHeight;
    // An inner list that is not at its top, or one that can be scrolled sideways, keeps the touch
    if (scrollsY && el.scrollTop > 0) return true;
    if (/(auto|scroll)/.test(cs.overflowX) && el.scrollWidth > el.clientWidth) return true;
  }
  return false;
}

export function PullToRefresh({ scrollRef }: { scrollRef: RefObject<HTMLElement | null> }) {
  const t = useT();
  const pathname = usePathname();
  const pillRef = useRef<HTMLDivElement>(null);
  const [phase, setPhase] = useState<Phase>("idle");
  const phaseRef = useRef<Phase>("idle");
  const skip = SKIP_PATHS.some((p) => pathname === p || pathname.startsWith(p + "/"));

  useEffect(() => {
    const root = scrollRef.current;
    // Touch screens only (no effect with a mouse)
    if (!root || skip || !window.matchMedia("(pointer: coarse)").matches) return;
    let startY = 0;
    let startX = 0;
    let tracking = false;
    let decided = false;
    let pull = 0;
    // When the page last moved (a fling that ends at the top is not a pull)
    let lastScrollAt = 0;
    const onScroll = () => {
      lastScrollAt = Date.now();
    };

    const set = (p: Phase) => {
      if (phaseRef.current === p) return;
      phaseRef.current = p;
      setPhase(p);
    };
    const place = (px: number) => {
      const el = pillRef.current;
      if (!el) return;
      el.style.transform = `translate(-50%, ${px - MAX_SHOW_PX}px)`;
      el.style.opacity = String(Math.min(1, px / 36));
    };
    const reset = () => {
      tracking = false;
      decided = false;
      pull = 0;
      if (phaseRef.current !== "refreshing") {
        set("idle");
        const el = pillRef.current;
        if (el) el.style.transition = "transform 180ms ease-out, opacity 180ms ease-out";
        place(0);
      }
    };

    const onStart = (e: TouchEvent) => {
      if (
        phaseRef.current === "refreshing" ||
        e.touches.length !== 1 ||
        root.scrollTop > 0 ||
        Date.now() - lastScrollAt < REST_MS ||
        blocked(e.target, root)
      ) {
        tracking = false;
        return;
      }
      tracking = true;
      decided = false;
      pull = 0;
      startY = e.touches[0].clientY;
      startX = e.touches[0].clientX;
      const el = pillRef.current;
      if (el) el.style.transition = "none";
    };
    const onMove = (e: TouchEvent) => {
      if (!tracking) return;
      if (e.touches.length !== 1 || root.scrollTop > 0) return reset();
      const dy = e.touches[0].clientY - startY;
      const dx = e.touches[0].clientX - startX;
      if (!decided) {
        // Wait for a clear direction: sideways or upwards is not ours
        if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return;
        // Clearly straight down only
        if (dy <= 0 || Math.abs(dx) * 1.5 > dy) {
          tracking = false;
          return;
        }
        decided = true;
      }
      if (dy <= 0) return reset();
      pull = dy;
      // Heavier the further it goes (feels like a firm pull)
      place(Math.min(MAX_SHOW_PX, dy * 0.4));
      set(dy > TRIGGER_PX ? "ready" : "pulling");
    };
    const onEnd = () => {
      if (!tracking) return;
      const go = phaseRef.current === "ready" && pull > TRIGGER_PX;
      tracking = false;
      if (!go) return reset();
      set("refreshing");
      const el = pillRef.current;
      if (el) el.style.transition = "transform 180ms ease-out";
      place(MAX_SHOW_PX * 0.6);
      // A short beat so the spinner is seen, then the page loads again
      setTimeout(() => window.location.reload(), 250);
    };

    root.addEventListener("scroll", onScroll, { passive: true });
    root.addEventListener("touchstart", onStart, { passive: true });
    root.addEventListener("touchmove", onMove, { passive: true });
    root.addEventListener("touchend", onEnd, { passive: true });
    root.addEventListener("touchcancel", reset, { passive: true });
    return () => {
      root.removeEventListener("scroll", onScroll);
      root.removeEventListener("touchstart", onStart);
      root.removeEventListener("touchmove", onMove);
      root.removeEventListener("touchend", onEnd);
      root.removeEventListener("touchcancel", reset);
    };
  }, [scrollRef, skip]);

  if (skip) return null;
  return (
    <div
      ref={pillRef}
      aria-hidden={phase === "idle"}
      role="status"
      className="pointer-events-none absolute left-1/2 z-20 flex items-center gap-2 rounded-full border border-orange-500/20 bg-white py-1.5 pl-2 pr-4 text-sm font-semibold text-zinc-100 shadow-[0_10px_24px_-12px_rgba(207,62,37,0.5)]"
      style={{ top: "calc(var(--bar-top, 4.75rem) + 0.25rem)", opacity: 0, transform: `translate(-50%, ${-MAX_SHOW_PX}px)` }}
    >
      <span className="icon-tile flex h-7 w-7 items-center justify-center rounded-full">
        {phase === "refreshing" ? (
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
        ) : (
          <ArrowDown className={`h-4 w-4 transition-transform duration-150 ${phase === "ready" ? "rotate-180" : ""}`} aria-hidden="true" />
        )}
      </span>
      {phase === "refreshing" ? t("Refreshing…") : phase === "ready" ? t("Release to refresh") : t("Pull to refresh")}
    </div>
  );
}
