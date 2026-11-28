/**
 * Work Vehicles Book: the hourly work timer. Pure maths (server and browser).
 *
 * The clock starts at Security's In time (IST, on the record's day). Working
 * time = time since In, minus paused periods, until the work is finished
 * (Finish work) or Security records Out, whichever comes first. Work is counted
 * in 1-hour blocks that repeat; when a block's 60 working minutes are done its
 * vehicle photo is due. Events are kept as supplement rows (kind "VEHICLE").
 */

export const VEHICLE_BOOK = "WORK_VEHICLES";
export const VEHICLE_KIND = "VEHICLE";
export const BLOCK_MIN = 60;

export type VehicleEventType = "PAUSE" | "RESUME" | "HOUR_PHOTO" | "FINISH" | "PAID";

export type VehicleEvent = {
  event: VehicleEventType;
  /** ISO instant */
  at: string;
  block?: number;
  photo?: string;
  remark?: string | null;
  amount?: number;
  mode?: string;
  /** Paid on (YYYY-MM-DD) */
  date?: string;
  by?: string;
};

/** What the timer needs from a record */
export type VehicleSource = {
  /** IST day of the record (YYYY-MM-DD) */
  entryDay: string;
  timeIn: string | null;
  timeOut: string | null;
  /** IST day Out was recorded (a stay can cross midnight) */
  outDay: string | null;
};

export type VehiclePause = { from: number; to: number | null };

export type VehicleState = {
  startedAt: number;
  /** When work ended (Finish work or Out); null while working */
  endAt: number | null;
  endedBy: "FINISH" | "OUT" | null;
  workMs: number;
  pausedMs: number;
  paused: boolean;
  pauses: VehiclePause[];
  /** Full 60-minute blocks completed */
  blocksDone: number;
  /** Minutes left in the block now running (60 when a block just started) */
  blockLeftMin: number;
  /** Hour photos taken, by block */
  photos: Record<number, string>;
  /** Blocks complete whose photo is still missing */
  missing: number[];
  finish: VehicleEvent | null;
  paid: VehicleEvent | null;
};

const hmOf = (v: string | null) => (v && /^\d{1,2}:\d{2}/.test(v) ? (v.length === 4 ? "0" + v : v.slice(0, 5)) : null);
const at = (day: string, hm: string) => Date.parse(`${day}T${hm}:00+05:30`);

/** Valid events of a record's supplements, oldest first */
export function vehicleEventsOf(supplements: { kind: string; data: unknown }[]): VehicleEvent[] {
  const out: VehicleEvent[] = [];
  for (const s of supplements) {
    if (s.kind !== VEHICLE_KIND || !s.data || typeof s.data !== "object") continue;
    const d = s.data as Partial<VehicleEvent>;
    if (typeof d.event !== "string" || typeof d.at !== "string" || !Number.isFinite(Date.parse(d.at))) continue;
    if (!["PAUSE", "RESUME", "HOUR_PHOTO", "FINISH", "PAID"].includes(d.event)) continue;
    out.push(d as VehicleEvent);
  }
  return out.sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
}

/** null when the record has no In time (older records) */
export function vehicleState(src: VehicleSource, events: VehicleEvent[], now: number): VehicleState | null {
  const inHm = hmOf(src.timeIn);
  if (!inHm) return null;
  const startedAt = at(src.entryDay, inHm);
  if (!Number.isFinite(startedAt)) return null;

  let outAt: number | null = null;
  const outHm = hmOf(src.timeOut);
  if (outHm) {
    let b = at(src.outDay || src.entryDay, outHm);
    if (Number.isFinite(b)) {
      if (b < startedAt && (src.outDay || src.entryDay) === src.entryDay) b += 86_400_000;
      outAt = b;
    }
  }
  const finish = events.find((e) => e.event === "FINISH") ?? null;
  const finishAt = finish ? Date.parse(finish.at) : null;
  const ends = [outAt, finishAt].filter((x): x is number => x !== null);
  const endAt = ends.length ? Math.max(startedAt, Math.min(...ends)) : null;
  const endedBy = endAt === null ? null : finishAt !== null && (outAt === null || finishAt <= outAt) ? "FINISH" : "OUT";
  const end = endAt ?? Math.max(now, startedAt);

  const pauses: VehiclePause[] = [];
  let open: number | null = null;
  for (const e of events) {
    const t = Date.parse(e.at);
    if (e.event === "PAUSE" && open === null) open = t;
    else if (e.event === "RESUME" && open !== null) {
      pauses.push({ from: open, to: t });
      open = null;
    }
  }
  if (open !== null) pauses.push({ from: open, to: null });
  let pausedMs = 0;
  for (const p of pauses) {
    const from = Math.max(p.from, startedAt);
    const to = Math.min(p.to ?? end, end);
    if (to > from) pausedMs += to - from;
  }
  const paused = open !== null && endAt === null;
  const workMs = Math.max(0, end - startedAt - pausedMs);
  const blocksDone = Math.floor(workMs / (BLOCK_MIN * 60_000));
  const blockLeftMin = BLOCK_MIN - Math.floor((workMs % (BLOCK_MIN * 60_000)) / 60_000);

  const photos: Record<number, string> = {};
  for (const e of events) if (e.event === "HOUR_PHOTO" && e.block && e.photo && !photos[e.block]) photos[e.block] = e.photo;
  const missing: number[] = [];
  for (let b = 1; b <= blocksDone; b++) if (!photos[b]) missing.push(b);

  return {
    startedAt,
    endAt,
    endedBy,
    workMs,
    pausedMs,
    paused,
    pauses,
    blocksDone,
    blockLeftMin,
    photos,
    missing,
    finish,
    paid: events.find((e) => e.event === "PAID") ?? null,
  };
}

/** Minutes as "3 h 10 min" (hours only when 60+) */
export function workText(ms: number, h = "h", m = "min"): string {
  const mins = Math.max(0, Math.floor(ms / 60_000));
  return mins >= 60 ? `${Math.floor(mins / 60)} ${h} ${mins % 60} ${m}` : `${mins} ${m}`;
}

/** Hours with two decimals, e.g. 3.17 */
export const workHours = (ms: number) => (Math.floor(ms / 60_000) / 60).toFixed(2);
