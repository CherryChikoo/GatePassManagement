"use client";

import { CalendarDays, History } from "lucide-react";
import { useT } from "@/components/providers/language-provider";

/** "2026-11-27" → "27 Nov 2026" */
function dayLabel(d: string) {
  const dt = new Date(`${d}T00:00:00Z`);
  return Number.isNaN(+dt) ? d : dt.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}

/**
 * Says plainly which days the list shows — Today, another day, or all dates — and, when
 * it is not today, offers a clear "Back to today". Tablet-sized (44 px button).
 */
export function ViewingDay({ date, today, onToday }: { date: string; today: string; onToday: () => void }) {
  const t = useT();
  // On today nothing is shown: the strip appears only when looking at earlier records
  if (date === today) return null;
  const text = date ? dayLabel(date) : t("All dates");
  return (
    <div
      role="status"
      className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-sky-500/25 bg-sky-500/[0.07] px-4 py-2.5"
    >
      <p className="flex min-w-0 items-center gap-2.5 text-[15px] font-semibold text-zinc-100">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sky-500/15 text-sky-700">
          <History className="h-4 w-4" aria-hidden="true" />
        </span>
        <span className="min-w-0">
          <span className="text-sky-800">{t("Showing past records")}: </span>
          {text}
        </span>
      </p>
      {(
        <button
          type="button"
          onClick={onToday}
          className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-full bg-gradient-to-b from-[#ff6a55] to-[#d23420] px-5 text-sm font-semibold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_10px_20px_-12px_rgba(210,52,32,0.7)] transition-[filter,transform] hover:brightness-105 active:scale-[0.98]"
        >
          <CalendarDays className="h-4 w-4" aria-hidden="true" /> {t("Back to today")}
        </button>
      )}
    </div>
  );
}
