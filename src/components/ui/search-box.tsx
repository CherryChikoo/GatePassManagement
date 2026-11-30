"use client";

import { useState } from "react";
import { CalendarDays, Search, X, CalendarRange, ChevronLeft, ChevronRight } from "lucide-react";
import { DateField } from "@/components/ui/date-field";
import { useT } from "@/components/providers/language-provider";
import { cn } from "@/lib/utils";
import { liftToTop } from "@/lib/ui/scroll-top";

/** The portal's rounded search box, with a clear button when something is typed. */
export function SearchBox({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  const t = useT();
  return (
    <div className="relative w-full md:min-w-0 md:flex-1">
      <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" aria-hidden="true" />
      <input
        type="search"
        value={value}
        maxLength={100}
        onChange={(e) => onChange(e.target.value)}
        enterKeyHint="search"
        onFocus={(e) => liftToTop(e.currentTarget)}
        onKeyDown={(e) => {
          // Search pressed: the keyboard goes away, the results are in full view
          if (e.key === "Enter") e.currentTarget.blur();
        }}
        placeholder={placeholder}
        aria-label={placeholder}
        className="h-12 w-full rounded-full border border-zinc-800 bg-zinc-900 pl-11 pr-11 text-base text-zinc-100 placeholder:text-zinc-500 outline-none transition-colors focus:border-orange-500/50 focus:ring-4 focus:ring-orange-500/10 [&::-webkit-search-cancel-button]:hidden"
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange("")}
          aria-label={t("Clear")}
          className="absolute right-1 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full text-zinc-500 hover:text-zinc-200"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

/** Toolbar day picker: coral calendar tile + the portal date box (same height as the search), with an optional "All dates" state and a reset chip. */
export function ToolbarDate({ value, onChange, max, allowAll }: { value: string; onChange: (v: string) => void; max: string; allowAll?: boolean }) {
  const t = useT();
  // One day earlier / later (the arrows), never past `max` (today)
  const shift = (days: number) => {
    const from = value || max;
    const d = new Date(`${from}T00:00:00Z`);
    if (Number.isNaN(+d)) return;
    d.setUTCDate(d.getUTCDate() + days);
    const next = d.toISOString().slice(0, 10);
    onChange(next > max ? max : next);
  };
  const atMax = !!value && value >= max;
  const arrow =
    "flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-zinc-300 transition-colors hover:bg-orange-500/10 hover:text-orange-600 disabled:pointer-events-none disabled:opacity-35";
  return (
    <div className="flex w-full items-center gap-2 md:w-fit md:shrink-0">
      {/* ‹ day › in one white pill */}
      <div className="flex min-w-0 flex-1 items-center gap-0.5 rounded-full border border-orange-500/25 bg-white p-1 shadow-[0_1px_2px_rgba(16,24,40,0.05)] md:flex-none">
        <button type="button" onClick={() => shift(-1)} aria-label={t("Previous day")} title={t("Previous day")} className={arrow}>
          <ChevronLeft className="h-5 w-5" aria-hidden="true" />
        </button>
        <span className="relative flex min-w-0 flex-1 items-center">
          <CalendarDays className="pointer-events-none absolute left-3 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-orange-600" aria-hidden="true" />
          <DateField
            showIcon={false}
            value={value}
            max={max}
            placeholder={t("All dates")}
            aria-label={t("Choose a day")}
            required={!allowAll}
            onChange={(e) => {
              const v = e.target.value;
              if (!v && !allowAll) return;
              onChange(v);
            }}
            className="h-10! min-w-0 flex-1 justify-center! rounded-full! border-0! bg-transparent! pl-9! pr-3! text-[15px]! font-semibold shadow-none! sm:h-10! md:w-44 md:flex-none"
          />
        </span>
        <button type="button" onClick={() => shift(1)} disabled={atMax} aria-label={t("Next day")} title={t("Next day")} className={arrow}>
          <ChevronRight className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>
      {/* A day is chosen: back to every date, as a clear button */}
      {allowAll && value && (
        <button
          type="button"
          onClick={() => onChange("")}
          className="inline-flex h-12 shrink-0 items-center justify-center gap-1.5 rounded-full border border-zinc-800 bg-white px-4 text-sm font-semibold text-zinc-200 shadow-[0_1px_2px_rgba(16,24,40,0.05)] transition-colors hover:border-orange-500/40 hover:text-orange-600"
        >
          <CalendarRange className="h-4 w-4 text-orange-600" aria-hidden="true" />
          {t("All dates")}
        </button>
      )}
    </div>
  );
}

/** Keeps the last loaded result while the next one loads, so only the list changes (no blank screen). */
export function useKeepPrevious<T>(data: T | undefined): { shown: T | undefined; stale: boolean } {
  const [last, setLast] = useState<T | undefined>(data);
  if (data !== undefined && data !== last) setLast(data);
  return { shown: data ?? last, stale: data === undefined && last !== undefined };
}

/** Scrolls the list into view smoothly, only when its top is off-screen (after a page change). */
export function scrollListIntoView(el: HTMLElement | null) {
  if (!el) return;
  const top = el.getBoundingClientRect().top;
  if (top < 0 || top > window.innerHeight * 0.8) el.scrollIntoView({ behavior: "smooth", block: "start" });
}
