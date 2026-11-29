"use client";

import { CalendarDays, History } from "lucide-react";
import { useT } from "@/components/providers/language-provider";
import { cn } from "@/lib/utils";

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
  const isToday = date === today;
  const text = isToday ? t("Today") : date ? dayLabel(date) : t("All dates");
  return (
    <div
      role="status"
      className={cn(
        "flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-2.5",
        isToday ? "bg-zinc-950" : "border border-sky-500/20 bg-sky-500/[0.06]"
      )}
    >
      <p className="flex min-w-0 items-center gap-2.5 text-[15px] font-semibold text-zinc-100">
        <span className={cn("flex h-8 w-8 shrink-0 items-center justify-center rounded-xl", isToday ? "bg-orange-500/10 text-orange-600" : "bg-sky-500/15 text-sky-700")}>
          {isToday ? <CalendarDays className="h-4 w-4" aria-hidden="true" /> : <History className="h-4 w-4" aria-hidden="true" />}
        </span>
        <span className="min-w-0">
          <span className="text-zinc-500">{t("Showing")}: </span>
          {text}
          {!isToday && <span className="ml-2 text-sm font-medium text-sky-700">· {t("past records")}</span>}
        </span>
      </p>
      {!isToday && (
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
