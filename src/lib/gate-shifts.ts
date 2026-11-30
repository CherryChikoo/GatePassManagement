/**
 * The three security shifts and when they run (IST). The ONE place to change the times.
 * Shift C runs past midnight: after 00:00 it still belongs to the previous date's duty plan.
 */
import { istDateString } from "@/lib/time/ist";

export type Shift = "A" | "B" | "C";

/** Start and end hour (0-24, IST) of each shift */
export const SHIFT_HOURS: Record<Shift, { from: number; to: number }> = {
  A: { from: 6, to: 14 },
  B: { from: 14, to: 22 },
  C: { from: 22, to: 6 },
};

const IST_OFFSET_MS = 330 * 60 * 1000;

/** The shift running at `now`, and the duty-plan date it belongs to ("YYYY-MM-DD", IST) */
export function currentShift(now: Date = new Date()): { shift: Shift; planDate: string } {
  const hour = new Date(now.getTime() + IST_OFFSET_MS).getUTCHours();
  for (const shift of ["A", "B", "C"] as const) {
    const { from, to } = SHIFT_HOURS[shift];
    const inside = from < to ? hour >= from && hour < to : hour >= from || hour < to;
    if (!inside) continue;
    // The after-midnight part of a night shift belongs to the previous day's plan
    const planDate = from > to && hour < to ? istDateString(new Date(now.getTime() - 24 * 3_600_000)) : istDateString(now);
    return { shift, planDate };
  }
  return { shift: "A", planDate: istDateString(now) };
}
