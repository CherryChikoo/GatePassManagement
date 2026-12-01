/**
 * Timing rules of the faculty "Permission" (1 hour) and Half-Day CL passes.
 * Pure helpers (safe on server and client). Nothing here touches the database.
 *
 * Stored on the pass (no schema change):
 * - Permission (ONE_HOUR): expectedExit = the time they plan to go out (or come in, for an
 *   Entry pass), expectedReturn = that + 1 hour (Exit pass only). At the exit scan both are
 *   moved to start FROM THE SCAN (late exit).
 * - Half-Day CL: expectedExit / expectedReturn = the session window (Admin sets the timings).
 *   Morning = an ENTRY pass (they come in when the session ends), Afternoon = an EXIT pass
 *   (they leave when it starts). One scan and the pass is closed.
 */

export const PERMISSION_MINUTES = 60;
/** Permission: the gate accepts the scan from this long before the planned start */
export const EARLY_SCAN_GRACE_MINUTES = 15;

export type HalfDayTimings = {
  morningStart: string;
  morningEnd: string;
  afternoonStart: string;
  afternoonEnd: string;
};

export const DEFAULT_HALF_DAY_TIMINGS: HalfDayTimings = {
  morningStart: "09:00",
  morningEnd: "12:30",
  afternoonStart: "12:30",
  afternoonEnd: "16:50",
};

type PassLike = {
  requestType?: string | null;
  type?: string | null;
  expectedExit?: string | Date | null;
  expectedReturn?: string | Date | null;
};

const clock = (v: string | Date) =>
  new Date(v).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", hour12: true, timeZone: "Asia/Kolkata" });

/** Half-Day CL: the morning half is an ENTRY pass, the afternoon half an EXIT pass */
export function halfDaySession(p: PassLike): "MORNING" | "AFTERNOON" | null {
  if (p.requestType !== "HALF_DAY_CL") return null;
  return p.type === "ENTRY" ? "MORNING" : "AFTERNOON";
}

/** "3:00 PM – 4:00 PM", or null when the pass has no time window */
export function facultyWindowText(p: PassLike): string | null {
  if (p.requestType !== "ONE_HOUR" && p.requestType !== "HALF_DAY_CL") return null;
  if (!p.expectedExit) return null;
  // Permission to come in: just the arrival time
  if (!p.expectedReturn) return clock(p.expectedExit);
  return `${clock(p.expectedExit)} – ${clock(p.expectedReturn)}`;
}

/** The moment this pass is meant to be scanned at the gate (null = no planned time) */
export function plannedScanAt(p: PassLike): Date | null {
  if (p.requestType === "ONE_HOUR") return p.expectedExit ? new Date(p.expectedExit) : null;
  if (p.requestType === "HALF_DAY_CL") {
    const at = p.type === "ENTRY" ? p.expectedReturn : p.expectedExit;
    return at ? new Date(at) : null;
  }
  return null;
}

/** Whole minutes the gate scan is after the planned moment (0 = on time or early) */
export function scanDelayMinutes(p: PassLike, now: Date = new Date()): number {
  const at = plannedScanAt(p);
  if (!at) return 0;
  return Math.max(0, Math.floor((now.getTime() - at.getTime()) / 60_000));
}

/**
 * The earliest gate scan allowed, or null. Permission: a little before the planned start.
 * Afternoon Half-Day CL: not before the session starts.
 */
export function earliestScanAt(p: PassLike): Date | null {
  if (p.type === "ENTRY") return null;
  if (p.requestType === "ONE_HOUR" && p.expectedExit) return new Date(new Date(p.expectedExit).getTime() - EARLY_SCAN_GRACE_MINUTES * 60_000);
  if (p.requestType === "HALF_DAY_CL" && p.expectedExit) return new Date(p.expectedExit);
  return null;
}

/** "HH:mm" + date string → UTC instant is done with istDateTime; this adds minutes to an instant */
export function addMinutes(d: Date, minutes: number): Date {
  return new Date(d.getTime() + minutes * 60_000);
}
