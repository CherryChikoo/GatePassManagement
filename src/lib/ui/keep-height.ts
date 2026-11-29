"use client";

import { useEffect, type RefObject } from "react";

/**
 * Stops the page jumping when a filter makes a list shorter.
 *
 * When the reader is scrolled down and changes a filter (dropdown, checkbox,
 * search box, tab), the list can get shorter; the browser then pulls the view
 * up, and pushes it down again when the list grows back. Right at the change —
 * before the list re-renders — the content keeps its current height as a
 * minimum, so the view stays where it is. Released only when the reader scrolls
 * again themselves (wheel, touch, keys) — any adjustment then blends into their
 * own scrolling instead of a sudden jump a moment later — or when they scroll
 * back to the top or open another page (`resetKey`).
 *
 * Typing a note (textarea) or picking a file is not a filter: no hold.
 */
/** Safety: a hold never outlives this (the reader left the page idle) */
const HOLD_MAX_MS = 60_000;
export function useKeepHeightOnFilter(
  scrollRef: RefObject<HTMLElement | null>,
  contentRef: RefObject<HTMLElement | null>,
  resetKey: string
) {
  useEffect(() => {
    const scroller = scrollRef.current;
    const content = contentRef.current;
    if (!scroller || !content) return;
    content.style.minHeight = "";
    let releaseTimer: ReturnType<typeof setTimeout> | null = null;
    const release = () => {
      if (releaseTimer) clearTimeout(releaseTimer);
      releaseTimer = null;
      content.style.minHeight = "";
    };

    const hold = (e: Event) => {
      if (scroller.scrollTop <= 0) return;
      const el = e.target as Element | null;
      if (el instanceof HTMLTextAreaElement || (el instanceof HTMLInputElement && el.type === "file")) return;
      if (e.type === "click" && !el?.closest('[role="tab"], [role="radio"], [aria-pressed]')) return;
      content.style.minHeight = `${content.offsetHeight}px`;
      if (releaseTimer) clearTimeout(releaseTimer);
      releaseTimer = setTimeout(release, HOLD_MAX_MS);
    };
    // The reader scrolls again: let go now (it reads as part of their own scroll)
    const onUserScroll = () => {
      if (content.style.minHeight) release();
    };
    const onKey = (e: KeyboardEvent) => {
      if (["PageUp", "PageDown", "Home", "End", "ArrowUp", "ArrowDown", " "].includes(e.key) && !(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement)) onUserScroll();
    };
    const onScroll = () => {
      if (scroller.scrollTop <= 0 && content.style.minHeight) release();
    };

    scroller.addEventListener("change", hold, true);
    scroller.addEventListener("input", hold, true);
    scroller.addEventListener("click", hold, true);
    scroller.addEventListener("scroll", onScroll, { passive: true });
    scroller.addEventListener("wheel", onUserScroll, { passive: true });
    scroller.addEventListener("touchmove", onUserScroll, { passive: true });
    window.addEventListener("keydown", onKey);
    return () => {
      scroller.removeEventListener("wheel", onUserScroll);
      scroller.removeEventListener("touchmove", onUserScroll);
      window.removeEventListener("keydown", onKey);
      scroller.removeEventListener("change", hold, true);
      scroller.removeEventListener("input", hold, true);
      scroller.removeEventListener("click", hold, true);
      scroller.removeEventListener("scroll", onScroll);
      release();
    };
  }, [scrollRef, contentRef, resetKey]);
}
