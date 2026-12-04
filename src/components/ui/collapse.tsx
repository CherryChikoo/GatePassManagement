"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

/**
 * Opens and closes its content with one smooth slide (height + fade), both
 * ways. The content stays on screen while it closes, then leaves.
 *
 * `standalone`: for a piece that appears on its own in a spaced page (e.g. a
 * notice strip) — it also slides in when it first shows, and once closed it
 * leaves the page entirely (no empty gap left in the spacing).
 */
export function Collapse({ open, children, className, standalone = false, lite = false }: { open: boolean; children: React.ReactNode; className?: string; standalone?: boolean; lite?: boolean }) {
  if (lite) return <LiteCollapse open={open} className={className}>{children}</LiteCollapse>;
  return <CollapseSlide open={open} className={className} standalone={standalone}>{children}</CollapseSlide>;
}

const LITE_OUT_MS = 200;

/**
 * Light open / close for rows in long lists: opens with a quick fade-and-drop, and on close the
 * content fades and lifts away for a moment before it leaves (no height animation: smooth on tablets).
 * Returns whether the content should still be drawn and the animation class for it.
 */
export function useLiteReveal(open: boolean): { shown: boolean; cls: string; closing: boolean } {
  const [shown, setShown] = useState(open);
  const [closing, setClosing] = useState(false);
  if (open && (!shown || closing)) {
    setShown(true);
    setClosing(false);
  }
  if (!open && shown && !closing) setClosing(true);
  useEffect(() => {
    if (!closing) return;
    const id = setTimeout(() => {
      setShown(false);
      setClosing(false);
    }, LITE_OUT_MS);
    return () => clearTimeout(id);
  }, [closing]);
  return {
    shown,
    closing,
    cls: closing ? "pointer-events-none animate-[collapseLiteOut_160ms_ease-in_forwards]" : "animate-[collapseLite_180ms_ease-out]",
  };
}

/**
 * Opens with a quick fade-and-drop; closes by folding its height away smoothly (with a fade), so
 * the rows below glide up instead of jumping when it leaves (also when opening another row closes it).
 */
/** The fold's two wrappers (outer grid that folds, inner clip): for rows that need their own markup (table rows) */
export const foldOuter = (closing: boolean) =>
  cn(
    "grid transition-[grid-template-rows,opacity] duration-200 ease-[cubic-bezier(0.22,0.61,0.36,1)] motion-reduce:transition-none",
    closing ? "pointer-events-none grid-rows-[0fr] opacity-0" : "grid-rows-[1fr]"
  );
export const foldInner = (closing: boolean) => cn("min-h-0", closing ? "overflow-hidden" : "animate-[collapseLite_180ms_ease-out]");

/** A list row's details with the smooth fold (children may be a function: built only while shown) */
export function LiteFold({ open, className, children }: { open: boolean; className?: string; children: React.ReactNode | (() => React.ReactNode) }) {
  const { shown, closing } = useLiteReveal(open);
  if (!shown) return null;
  return (
    <div className={foldOuter(closing)}>
      <div className={foldInner(closing)}>
        <div className={className}>{typeof children === "function" ? children() : children}</div>
      </div>
    </div>
  );
}

function LiteCollapse({ open, className, children }: { open: boolean; className?: string; children: React.ReactNode }) {
  return <LiteFold open={open} className={className}>{children}</LiteFold>;
}

/**
 * `lite`: for long lists on tablets — the content appears at once with a short
 * fade-and-drop (only opacity / transform move, nothing else on the page).
 */
function CollapseSlide({ open, children, className, standalone }: { open: boolean; children: React.ReactNode; className?: string; standalone: boolean }) {
  const [shown, setShown] = useState(open);
  // Opening: put the content in at once (it slides open)
  if (open && !shown) setShown(true);
  // Standalone: first drawn closed, then opened on the next frame, so it slides in
  const [entered, setEntered] = useState(!standalone);
  useEffect(() => {
    if (!standalone) return;
    if (!open) {
      setEntered(false);
      return;
    }
    const id = requestAnimationFrame(() => requestAnimationFrame(() => setEntered(true)));
    return () => cancelAnimationFrame(id);
  }, [open, standalone]);
  // With reduced motion no transition ends: leave after the slide time anyway
  useEffect(() => {
    if (open || !shown) return;
    const id = setTimeout(() => setShown(false), 350);
    return () => clearTimeout(id);
  }, [open, shown]);
  const expanded = open && entered;
  if (standalone && !shown) return null;
  return (
    <div
      className={cn(
        "grid transition-[grid-template-rows,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
        expanded ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0",
        className
      )}
      onTransitionEnd={(e) => {
        // Closed: the content leaves once the slide is done
        if (!open && e.target === e.currentTarget) setShown(false);
      }}
      aria-hidden={!open}
    >
      <div className="min-h-0 overflow-hidden" inert={!open}>{shown && children}</div>
    </div>
  );
}
