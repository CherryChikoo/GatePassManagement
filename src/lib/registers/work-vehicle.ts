/**
 * Work Vehicles Book: the hourly work timer. Pure maths (server and browser).
 *
 * The clock starts when the Civil Engineer or Civil Supervisor presses Start
 * (records made before the Start button existed start at Security's In time).
 * Until then the vehicle is "waiting to start" and no time counts. Working
 * time = time since Start, minus breaks (paused periods), until the work is
 * ended (End = Finish work) or the vehicle is marked Out, whichever comes first. Work is counted
 * in 1-hour blocks that repeat; when a block's 60 working minutes are done its
 * vehicle photo is due. Events are kept as supplement rows (kind "VEHICLE").
 */

export const VEHICLE_BOOK = "WORK_VEHICLES";
export const VEHICLE_KIND = "VEHICLE";
export const BLOCK_MIN = 60;
/** A block's photo is "due" for this many minutes after the block ends, then "overdue" */
export const GRACE_MIN = 10;

export type VehicleEventType = "START" | "PAUSE" | "RESUME" | "HOUR_PHOTO" | "FINISH" | "PAID" | "MISSED";

/**
 * Records made before this instant (before the Start button existed) start
 * their clock at Security's In time; later ones wait for Start.
 * Set to the day the Start button goes live.
 */
export const START_BUTTON_FROM = Date.parse("2026-11-29T20:51:00+05:30");

export type VehicleEvent = {
  event: VehicleEventType;
  /** ISO instant */
  at: string;
  block?: number;
  photo?: string;
  /** HOUR_PHOTO: minutes taken after the grace window (0 = on time); set by the server */
  late?: number;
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
  /** Made before the Start button existed: the clock starts at the In time */
  legacyStart?: boolean;
};

export type VehiclePause = { from: number; to: number | null };

export type VehicleState = {
  /** Start was pressed (or an older record: started at In) */
  started: boolean;
  /** Inside, not started yet, not ended: Start is the next step */
  waiting: boolean;
  /** When the clock started (0 while waiting) */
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
  /** Minutes late per photographed block (0 = on time; older photos without the figure count as on time) */
  photoLate: Record<number, number>;
  /** Blocks complete whose photo is still missing (hours marked "can't take photo" are not here) */
  missing: number[];
  /** The same blocks with the instant each ended and whether the grace window is over */
  missingInfo: { block: number; endedAt: number; overdue: boolean }[];
  /** Hours marked "can't take photo", with the reason */
  missed: { block: number; remark: string; by?: string }[];
  /** Counts for payment proof */
  proof: { blocks: number; onTime: number; late: number; missed: number };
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
    if (!["START", "PAUSE", "RESUME", "HOUR_PHOTO", "FINISH", "PAID", "MISSED"].includes(d.event)) continue;
    out.push(d as VehicleEvent);
  }
  return out.sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
}

/**
 * The wall-clock instant working time reached `block` full blocks (start + pauses).
 * `end` caps an open pause.
 */
export function blockEndInstant(startedAt: number, pauses: VehiclePause[], block: number, end: number): number {
  let remaining = block * BLOCK_MIN * 60_000;
  let cursor = startedAt;
  for (const p of [...pauses].sort((a, b) => a.from - b.from)) {
    const from = Math.max(p.from, cursor);
    const to = Math.min(p.to ?? end, end);
    if (to <= from) continue;
    const workable = from - cursor;
    if (remaining <= workable) return cursor + remaining;
    remaining -= workable;
    cursor = to;
  }
  return cursor + remaining;
}

/** null when the record has no In time (older records) */
export function vehicleState(src: VehicleSource, events: VehicleEvent[], now: number): VehicleState | null {
  const inHm = hmOf(src.timeIn);
  if (!inHm) return null;
  const inAt = at(src.entryDay, inHm);
  if (!Number.isFinite(inAt)) return null;
  const startEvent = events.find((e) => e.event === "START") ?? null;
  const started = !!startEvent || !!src.legacyStart;
  const startedAt = startEvent ? Date.parse(startEvent.at) : inAt;

  let outAt: number | null = null;
  const outHm = hmOf(src.timeOut);
  if (outHm) {
    let b = at(src.outDay || src.entryDay, outHm);
    if (Number.isFinite(b)) {
      if (b < inAt && (src.outDay || src.entryDay) === src.entryDay) b += 86_400_000;
      outAt = b;
    }
  }
  const finish = events.find((e) => e.event === "FINISH") ?? null;
  const finishAt = finish ? Date.parse(finish.at) : null;
  const paid = events.find((e) => e.event === "PAID") ?? null;
  // Not started: no time counts; it can still be marked Out (then it is over, with 0 time)
  if (!started) {
    const endAt = outAt;
    return {
      started: false,
      waiting: endAt === null,
      startedAt: 0,
      endAt,
      endedBy: endAt === null ? null : "OUT",
      workMs: 0,
      pausedMs: 0,
      paused: false,
      pauses: [],
      blocksDone: 0,
      blockLeftMin: BLOCK_MIN,
      photos: {},
      photoLate: {},
      missing: [],
      missingInfo: [],
      missed: [],
      proof: { blocks: 0, onTime: 0, late: 0, missed: 0 },
      finish,
      paid,
    };
  }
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
  const photoLate: Record<number, number> = {};
  for (const e of events) if (e.event === "HOUR_PHOTO" && e.block && e.photo && photoLate[e.block] === undefined) photoLate[e.block] = Math.max(0, Math.floor(Number(e.late) || 0));
  const missed: VehicleState["missed"] = [];
  for (const e of events) {
    if (e.event !== "MISSED" || !e.block || photos[e.block] || missed.some((m) => m.block === e.block)) continue;
    missed.push({ block: e.block, remark: typeof e.remark === "string" ? e.remark : "", by: e.by });
  }
  const missing: number[] = [];
  const missingInfo: VehicleState["missingInfo"] = [];
  for (let b = 1; b <= blocksDone; b++) {
    if (photos[b] || missed.some((m) => m.block === b)) continue;
    missing.push(b);
    const endedAt = blockEndInstant(startedAt, pauses, b, end);
    missingInfo.push({ block: b, endedAt, overdue: now > endedAt + GRACE_MIN * 60_000 });
  }
  const lateN = Object.values(photoLate).filter((m) => m > 0).length;
  const proof = { blocks: blocksDone, onTime: Object.keys(photos).length - lateN, late: lateN, missed: missed.filter((m) => m.block <= blocksDone).length };

  return {
    started: true,
    waiting: false,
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
    photoLate,
    missing,
    missingInfo,
    missed,
    proof,
    finish,
    paid,
  };
}

/** Minutes as "3 h 10 min" (hours only when 60+) */
export function workText(ms: number, h = "h", m = "min"): string {
  const mins = Math.max(0, Math.floor(ms / 60_000));
  return mins >= 60 ? `${Math.floor(mins / 60)} ${h} ${mins % 60} ${m}` : `${mins} ${m}`;
}

/** Hours with two decimals, e.g. 3.17 */
export const workHours = (ms: number) => (Math.floor(ms / 60_000) / 60).toFixed(2);
