"use client";

import { useState } from "react";
import { CalendarDays, ChevronDown, Search, X } from "lucide-react";
import { DateField } from "@/components/ui/date-field";
import { useT } from "@/components/providers/language-provider";
import { cn } from "@/lib/utils";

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
  return (
    <div className="relative flex w-full items-center md:w-fit md:shrink-0">
      <span className="icon-tile pointer-events-none absolute left-1.5 top-1/2 z-10 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full" aria-hidden="true">
        <CalendarDays className="h-4 w-4" />
      </span>
      <DateField
        showIcon={false}
        value={value}
        max={max}
        placeholder={t("All dates")}
        aria-label={t("All dates")}
        required={!allowAll}
        onChange={(e) => {
          const v = e.target.value;
          if (!v && !allowAll) return;
          onChange(v);
        }}
        className={cn("h-12 min-w-0 flex-1 rounded-full! bg-white! pl-[3.25rem]! text-[15px]! font-semibold sm:h-12 md:w-60 md:flex-none", allowAll && value ? "pr-12!" : "pr-10!")}
      />
      {/* A day is chosen: a small ✕ inside the box goes back to all dates */}
      {allowAll && value ? (
        <button
          type="button"
          onClick={() => onChange("")}
          aria-label={t("All dates")}
          title={t("All dates")}
          className="group absolute right-0.5 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full"
        >
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-zinc-950 text-zinc-400 transition-colors group-hover:bg-orange-500/10 group-hover:text-orange-600">
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
        </button>
      ) : (
        <ChevronDown className="pointer-events-none absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" aria-hidden="true" />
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
