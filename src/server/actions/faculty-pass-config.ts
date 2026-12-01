"use server";

/** Admin → Notifications: Half-Day CL session timings for faculty passes. */
import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth/helpers";
import { isValidTime } from "@/lib/time/ist";
import type { HalfDayTimings } from "@/lib/passes/faculty-window";
import { saveHalfDayTimings } from "@/lib/passes/half-day-config";

export async function saveHalfDaySettings(input: HalfDayTimings): Promise<{ success: true } | { error: string }> {
  await requireRole("ADMIN");
  const v = {
    morningStart: String(input.morningStart ?? "").trim(),
    morningEnd: String(input.morningEnd ?? "").trim(),
    afternoonStart: String(input.afternoonStart ?? "").trim(),
    afternoonEnd: String(input.afternoonEnd ?? "").trim(),
  };
  if (![v.morningStart, v.morningEnd, v.afternoonStart, v.afternoonEnd].every(isValidTime)) return { error: "Enter valid times" };
  if (v.morningStart >= v.morningEnd) return { error: "The morning must end after it starts" };
  if (v.afternoonStart >= v.afternoonEnd) return { error: "The afternoon must end after it starts" };
  if (v.morningEnd > v.afternoonStart) return { error: "The afternoon cannot start before the morning ends" };
  if (!(await saveHalfDayTimings(v))) return { error: "Could not save. Has faculty_pass_config.sql been run?" };
  revalidatePath("/admin/notifications");
  return { success: true };
}
