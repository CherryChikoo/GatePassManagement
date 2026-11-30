"use client";

import { useEffect } from "react";
import { liftToTop } from "@/lib/ui/scroll-top";

/** Any search box in the portal (whatever screen or login it is on) */
const SEARCH_BOX =
  'input[type="search"], input[enterkeyhint="search"], input[data-search], input[placeholder*="Search" i], input[placeholder*="search" i], input[aria-label*="Search" i], input[placeholder*="వెతకండి"]';

/**
 * Phones / tablets, every login: a search box that is tapped moves up to just under the top bar,
 * so the results show between it and the keyboard (never hidden behind it). The keyboard's
 * Search key closes the keyboard, leaving the results in full view.
 */
export function SearchLift() {
  useEffect(() => {
    const onFocus = (e: FocusEvent) => {
      const el = e.target;
      if (el instanceof HTMLInputElement && el.matches(SEARCH_BOX)) liftToTop(el);
    };
    const onKey = (e: KeyboardEvent) => {
      const el = e.target;
      if (e.key !== "Enter" || !(el instanceof HTMLInputElement) || !el.matches(SEARCH_BOX)) return;
      // Inside a form, Enter keeps doing what the form wants; the keyboard just goes away
      if (window.matchMedia("(pointer: coarse)").matches) setTimeout(() => el.blur(), 0);
    };
    document.addEventListener("focusin", onFocus);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("focusin", onFocus);
      document.removeEventListener("keydown", onKey);
    };
  }, []);
  return null;
}
