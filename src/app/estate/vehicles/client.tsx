"use client";

import { useRef, useState, useEffect } from "react";
import { SearchBox, ToolbarDate, useKeepPrevious, scrollListIntoView } from "@/components/ui/search-box";
import { useDebounced } from "@/hooks/use-paged-list";
import { BadgeCheck, Camera, CheckCircle2, Clock, Loader2, Pause, Play, Timer, Truck, Wallet, ChevronRight, LogIn } from "lucide-react";
import { useT } from "@/components/providers/language-provider";
import { StatCard, Modal } from "@/components/ui/primitives";
import { Button } from "@/components/ui/button";
import { PagerBar } from "@/components/ui/pager-bar";
import { PhotoInput, StoredPhoto } from "@/components/registers/register-form";
import { formatFieldValue, newClientToken } from "@/components/registers/format";
import { registerMessage } from "@/components/registers/localize";
import { useMinuteClock } from "@/components/visits/hub-tiles";
import { BILL_PAY_MODES } from "@/lib/registers/definitions";
import { BLOCK_MIN, VEHICLE_BOOK, vehicleState, workHours, type VehicleState } from "@/lib/registers/work-vehicle";
import type { VehicleBoard, VehicleRow } from "@/server/actions/registers";
import { useGateData } from "@/lib/gate-cache";
import { callGate } from "@/lib/gate-call";
import { useLiveTopics } from "@/lib/realtime/live";
import type { Translate } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { RecordPopup } from "@/components/registers/register-pages";

// Any save in the Work Vehicles Book (Security's In / Out, or ours) refreshes the screen
const LIVE = [`reg:${VEHICLE_BOOK}`];

const FIELD = "flex h-12 w-full rounded-2xl border-[1.5px] border-zinc-600 bg-zinc-950 px-4 text-base text-zinc-100 outline-none focus:border-orange-500 focus:bg-zinc-900";
const clock = (ms: number) => new Date(ms).toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata", hour: "numeric", minute: "2-digit", hour12: true });
const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });

function dur(t: Translate, ms: number) {
  const mins = Math.max(0, Math.floor(ms / 60_000));
  return mins >= 60 ? t("{h} h {m} min", { h: Math.floor(mins / 60), m: mins % 60 }) : t("{m} min", { m: mins });
}

/** "1:02:35" (or "2:35" under an hour) */
function tick(ms: number) {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const sec = String(total % 60).padStart(2, "0");
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${sec}` : `${m}:${sec}`;
}
/** Working vehicles per page */
const WORKING_PAGE = 6;

type Dialog = { kind: "hour" | "finish" | "paid"; row: VehicleRow; state: VehicleState };

export function VehiclesView({ canPay }: { canPay: boolean }) {
  // A tapped finished vehicle opens its record right here
  const [openRecord, setOpenRecord] = useState<{ id: string; date: string } | null>(null);
  const t = useT();
  const minuteNow = useMinuteClock(true);
  const [secondNow, setSecondNow] = useState(() => Date.now());
  const [workingPage, setWorkingPage] = useState(1);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const q = useDebounced(search, 300).slice(0, 100);
  // "" = all dates (default); a day filters the Finished list only
  const [day, setDay] = useState("");
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { data, error: loadError, reload } = useGateData<VehicleBoard>(`estate-vehicles|${page}|${q}|${day}`, () => callGate("getVehicleBoard", [page, q, day], 15_000) as Promise<VehicleBoard>, LIVE);
  useLiveTopics(LIVE, () => {});
  const kept = useKeepPrevious(data);
  const ok = kept.shown && "success" in kept.shown ? kept.shown : null;
  // null = not chosen: Working now if any vehicle is working, else Finished
  const [tab, setTab] = useState<"working" | "finished" | null>(null);
  const view = tab ?? (!ok || ok.counts.working > 0 ? "working" : "finished");
  // Live countdown: ticks every second while the Working now list is open and has vehicles
  const ticking = view === "working" && !!ok && ok.working.length > 0;
  useEffect(() => {
    if (!ticking) return;
    const id = setInterval(() => setSecondNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [ticking]);
  const now = ticking ? Math.max(minuteNow, secondNow) : minuteNow;
  const workingRows = ok ? ok.working.slice((workingPage - 1) * WORKING_PAGE, workingPage * WORKING_PAGE) : [];
  const listRef = useRef<HTMLDivElement>(null);
  const goPage = (p: number) => {
    setPage(p);
    scrollListIntoView(listRef.current);
  };

  async function quick(row: VehicleRow, fn: "pauseVehicle" | "resumeVehicle") {
    if (busyId) return;
    setBusyId(row.id);
    setError(null);
    try {
      const res: any = fn === "pauseVehicle" ? await callGate("pauseVehicle", [row.id, "", newClientToken()]) : await callGate("resumeVehicle", [row.id, newClientToken()]);
      if (res?.error) setError(res.error);
      else await reload();
    } catch {
      setError("Could not save. Please try again.");
    }
    setBusyId(null);
  }

  return (
    <div className="mx-auto w-full max-w-7xl space-y-5 sm:space-y-6">
      {openRecord && (
        <RecordPopup registerKey={VEHICLE_BOOK} id={openRecord.id} date={openRecord.date} estateRole={canPay ? "CIVIL_ENGINEER" : "ESTATE_MANAGER"} onClose={() => setOpenRecord(null)} />
      )}
      <h1 className="text-2xl font-light tracking-tight text-zinc-100 sm:text-3xl">{t("Work vehicles")}</h1>
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <SearchBox value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder={t("Search vehicles…")} />
        <ToolbarDate value={day} max={today()} allowAll onChange={(v) => { setDay(v); setPage(1); }} />
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
        <StatCard title={t("Working now")} value={ok ? ok.counts.working : 0} icon={<Truck />} tone="entry" />
        <StatCard title={t("Photo due")} value={ok ? ok.counts.photoDue : 0} icon={<Camera />} tone="alert" />
        <StatCard title={t("Finished, not paid")} value={ok ? ok.counts.unpaid : 0} icon={<Wallet />} tone="waiting" />
      </div>

      <div role="tablist" className="relative isolate grid w-full grid-cols-2 gap-1.5 rounded-full border border-orange-500/15 bg-white p-1.5 shadow-[inset_0_1px_2px_rgba(16,24,40,0.06)] sm:w-[380px]">
        {/* The red-orange pill slides under the chosen tab */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute bottom-1.5 left-1.5 top-1.5 -z-10 w-[calc((100%-18px)/2)] rounded-full bg-gradient-to-b from-[#ff6a55] to-[#d23420] shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_8px_18px_-10px_rgba(210,52,32,0.7)] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
          style={{ transform: view === "working" ? "translateX(0)" : "translateX(calc(100% + 6px))" }}
        />
        {([
          ["working", t("Working now"), ok?.counts.working],
          ["finished", t("Finished"), ok?.total],
        ] as const).map(([key, title, n]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={view === key}
            // Only the view changes (both lists are already loaded): no reload, no spinner
            onClick={() => setTab(key)}
            className={cn(
              "h-10 whitespace-nowrap rounded-full px-4 text-sm font-semibold transition-colors duration-300",
              view === key ? "text-white" : "text-zinc-400 hover:text-zinc-100"
            )}
          >
            {title} · {n ?? 0}
          </button>
        ))}
      </div>

      {(loadError && !kept.shown) || (kept.shown && "error" in kept.shown && !kept.stale) ? (
        <p role="alert" className="rounded-2xl bg-red-500/10 px-4 py-3 text-sm text-red-600">{t("Could not load. Please try again.")}</p>
      ) : null}
      {error && <p role="alert" className="rounded-2xl bg-red-500/10 px-4 py-3 text-sm font-medium text-red-600">{registerMessage(t, error)}</p>}

      <div ref={listRef} className="relative scroll-mt-4 space-y-3" aria-busy={kept.stale}>
      {kept.stale && (
        <span className="absolute -top-3 right-2 z-10 flex h-8 w-8 items-center justify-center rounded-full bg-white shadow-card">
          <Loader2 className="h-4 w-4 animate-spin text-orange-500" aria-label={t("Loading…")} />
        </span>
      )}
      {view === "working" && (
      <section className="space-y-3">
        {ok && ok.working.length === 0 && (
          <div className="glass-card flex flex-col items-center gap-3 rounded-3xl px-5 py-10 text-center">
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-orange-500/10 text-orange-500">
              <Truck className="h-7 w-7" aria-hidden="true" />
            </span>
            <p className="text-base font-semibold text-zinc-100">{t("No vehicle is working now.")}</p>
            {ok.total > 0 && (
              <button
                type="button"
                onClick={() => setTab("finished")}
                className="inline-flex h-10 items-center gap-1.5 rounded-full border border-orange-500/25 bg-orange-500/5 px-4 text-sm font-semibold text-orange-600 transition-colors hover:bg-orange-500/10"
              >
                {t("See finished vehicles")} <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>
        )}
        {ok && ok.working.length > WORKING_PAGE && (
          <PagerBar page={workingPage} pageSize={WORKING_PAGE} total={ok.working.length} onPageChange={(p) => { setWorkingPage(p); scrollListIntoView(listRef.current); }} itemLabel={t("vehicles")} />
        )}
        <div className={cn("grid grid-cols-1 gap-3 lg:gap-4", ok && ok.working.length > 1 && "xl:grid-cols-2")}>
          {workingRows.map((row) => {
            const st = vehicleState(row.src, row.events, now);
            if (!st) return null;
            const busy = busyId === row.id;
            const inBlock = (st.workMs % (BLOCK_MIN * 60_000)) / (BLOCK_MIN * 60_000);
            return (
              <article
                key={row.id}
                role="button"
                tabIndex={0}
                onClick={() => setOpenRecord({ id: row.id, date: row.src.entryDay })}
                onKeyDown={(e) => {
                  if (e.target === e.currentTarget && (e.key === "Enter" || e.key === " ")) {
                    e.preventDefault();
                    setOpenRecord({ id: row.id, date: row.src.entryDay });
                  }
                }}
                className="glass-card cursor-pointer space-y-4 rounded-3xl p-4 transition-transform duration-200 active:scale-[0.995] sm:p-5"
              >
                {/* 1. Which vehicle: photo, name, where, since when — and its state */}
                <div className="flex items-start gap-3 sm:gap-4">
                  <VehicleThumb photo={row.photo} />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <p className="min-w-0 break-words text-lg font-semibold leading-snug text-zinc-100">{row.number ?? row.details ?? t("Vehicle")}</p>
                      <StateChip st={st} />
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      {row.workArea && <span className="rounded-full bg-zinc-950 px-2.5 py-1 text-xs font-semibold text-zinc-300">{row.workArea}</span>}
                      {row.number && row.details && <span className="rounded-full bg-zinc-950 px-2.5 py-1 text-xs font-semibold text-zinc-300">{row.details}</span>}
                      <span className="inline-flex items-center gap-1 rounded-full bg-sky-500/10 px-2.5 py-1 text-xs font-semibold text-sky-700">
                        <LogIn className="h-3.5 w-3.5" aria-hidden="true" /> {t("In at {time}", { time: clock(st.startedAt) })}
                      </span>
                    </div>
                  </div>
                </div>

                {/* 2. The timer: time worked, this hour's progress, time left */}
                <div className="rounded-2xl bg-zinc-950 px-4 py-3.5">
                  <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
                    <div>
                      <p className="text-xs font-medium text-zinc-500">{t("Worked")}</p>
                      <p className="text-3xl font-light leading-tight tracking-tight tabular-nums text-zinc-100 sm:text-4xl">{tick(st.workMs)}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-semibold text-zinc-200">{st.paused ? t("Paused") : t("Hour {n}", { n: st.blocksDone + 1 })}</p>
                      {st.paused ? (
                        <p className="text-xs font-medium tabular-nums text-zinc-500">{t("Since {time}", { time: clock(st.pauses[st.pauses.length - 1].from) })}</p>
                      ) : (
                        <p className="text-lg font-semibold tabular-nums text-orange-600">
                          {tick(BLOCK_MIN * 60_000 - (st.workMs % (BLOCK_MIN * 60_000)))} <span className="text-xs font-medium text-zinc-500">{t("left")}</span>
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="mt-3 h-2 overflow-hidden rounded-full bg-zinc-800" role="progressbar" aria-valuenow={Math.round(inBlock * 100)} aria-valuemin={0} aria-valuemax={100}>
                    <div
                      className={cn("h-full rounded-full transition-[width] duration-700", st.paused ? "bg-amber-500" : "bg-gradient-to-r from-[#ff6a55] to-[#d23420]")}
                      style={{ width: `${Math.max(2, Math.round(inBlock * 100))}%` }}
                    />
                  </div>
                  {st.pausedMs > 0 && <p className="mt-2 text-xs font-medium text-zinc-500">{t("Paused in total: {time}", { time: dur(t, st.pausedMs) })}</p>}
                </div>

                {/* 3. An hour photo is due: the one thing to do first */}
                {st.missing.length > 0 && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setDialog({ kind: "hour", row, state: st });
                    }}
                    className={`flex h-12 w-full items-center justify-center gap-2 rounded-full text-sm font-semibold bg-gradient-to-b from-[#ff6a55] to-[#d23420] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_10px_20px_-12px_rgba(210,52,32,0.7)] transition-[filter,transform] hover:brightness-105 active:scale-[0.98]`}
                  >
                    <Camera className="h-5 w-5" aria-hidden="true" /> {t("Take the photo for hour {n}", { n: st.missing[0] })}
                  </button>
                )}

                {/* 4. Actions: Pause / Resume and Finish work, equal and side by side */}
                <div className="grid grid-cols-2 gap-2 sm:flex sm:justify-end" onClick={(e) => e.stopPropagation()}>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => quick(row, st.paused ? "resumeVehicle" : "pauseVehicle")}
                    className="inline-flex h-11 items-center justify-center gap-2 rounded-full border border-zinc-800 bg-white px-5 text-sm font-semibold text-zinc-200 transition-colors hover:border-orange-500/40 hover:text-orange-600 disabled:opacity-60 sm:min-w-[150px]"
                  >
                    {busy ? (
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    ) : st.paused ? (
                      <Play className="h-4 w-4 text-orange-500" aria-hidden="true" />
                    ) : (
                      <Pause className="h-4 w-4 text-orange-500" aria-hidden="true" />
                    )}
                    {st.paused ? t("Resume") : t("Pause")}
                  </button>
                  <button
                    type="button"
                    disabled={busy || st.missing.length > 0}
                    onClick={() => setDialog({ kind: "finish", row, state: st })}
                    className={`inline-flex h-11 items-center justify-center gap-2 rounded-full px-5 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50 sm:min-w-[170px] bg-gradient-to-b from-[#ff6a55] to-[#d23420] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_10px_20px_-12px_rgba(210,52,32,0.7)] transition-[filter,transform] hover:brightness-105 active:scale-[0.98]`}
                  >
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> {t("Finish work")}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </section>
      )}

      {view === "finished" && (
      <section className={cn("space-y-3 transition-opacity", kept.stale && "opacity-60")}>
        {ok && ok.finished.length === 0 && <p className="glass-card rounded-3xl px-5 py-8 text-center text-base font-medium text-zinc-400">{t("No finished vehicles yet.")}</p>}
        <ul className="space-y-3">
          {ok?.finished.map((row) => {
            const st = vehicleState(row.src, row.events, now);
            if (!st) return null;
            return (
              <li key={row.id}>
                {/* Tap the row: the record opens here (photos, timer, history); the action stays on the right */}
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => setOpenRecord({ id: row.id, date: row.src.entryDay })}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setOpenRecord({ id: row.id, date: row.src.entryDay });
                    }
                  }}
                  className="glass-card group flex cursor-pointer flex-col gap-4 rounded-3xl p-4 transition-transform duration-200 active:scale-[0.995] sm:flex-row sm:items-center sm:p-5"
                >
                  <div className="flex min-w-0 flex-1 items-start gap-3 sm:gap-4">
                    <VehicleThumb photo={row.photo} />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="break-words text-base font-semibold leading-snug text-zinc-100">{row.number ?? row.details ?? t("Vehicle")}</p>
                        <span
                          className={cn(
                            "rounded-full px-2.5 py-0.5 text-xs font-semibold",
                            st.paid ? "bg-emerald-500/10 text-emerald-700" : st.missing.length > 0 ? "bg-red-500/10 text-red-600" : "bg-amber-500/15 text-amber-700"
                          )}
                        >
                          {st.paid ? t("Paid") : st.missing.length > 0 ? t("Photo due for hour {n}", { n: st.missing[0] }) : t("Not paid")}
                        </span>
                      </div>
                      <dl className="mt-3 grid grid-cols-2 gap-x-6 gap-y-2.5 lg:grid-cols-4">
                        {row.workArea && <VCell label={t("Work area")} value={row.workArea} />}
                        <VCell label={t("Date")} value={formatFieldValue({ key: "d", label: "", type: "date" }, row.src.entryDay)} />
                        <VCell label={t("Time")} value={`${clock(st.startedAt)} – ${clock(st.endAt ?? st.startedAt)}`} />
                        <VCell label={t("Worked")} value={`${dur(t, st.workMs)} · ${workHours(st.workMs)} ${t("h")}`} />
                      </dl>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2 sm:justify-end" onClick={(e) => e.stopPropagation()}>
                    {st.paid ? (
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-3 py-1.5 text-sm font-semibold text-emerald-700">
                        <BadgeCheck className="h-4 w-4" aria-hidden="true" />
                        {st.paid.by ? t("Paid by {name}", { name: st.paid.by }) : t("Paid")}
                        {st.paid.amount ? ` · ₹${st.paid.amount}` : ""}
                      </span>
                    ) : st.missing.length > 0 ? (
                      <Button className="h-11" onClick={() => setDialog({ kind: "hour", row, state: st })}>
                        <Camera className="h-5 w-5" aria-hidden="true" /> {t("Take photo")}
                      </Button>
                    ) : canPay ? (
                      <Button variant="success" className="h-11" onClick={() => setDialog({ kind: "paid", row, state: st })}>
                        <Wallet className="h-5 w-5" aria-hidden="true" /> {t("Mark paid")}
                      </Button>
                    ) : null}
                    <ChevronRight className="hidden h-5 w-5 shrink-0 text-orange-500 sm:block" aria-hidden="true" />
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
        {ok && <PagerBar page={ok.page} pageSize={ok.pageSize} total={ok.total} onPageChange={goPage} itemLabel={t("records")} />}
        <p className="px-1 text-xs text-zinc-500">{t("Finished vehicles show the last 60 days.")}</p>
      </section>
      )}
      </div>

      {dialog && (
        <ActionDialog
          key={`${dialog.kind}-${dialog.row.id}-${dialog.kind === "hour" ? dialog.state.missing[0] : ""}`}
          dialog={dialog}
          onClose={() => setDialog(null)}
          onDone={async () => {
            setDialog(null);
            await reload();
          }}
        />
      )}
    </div>
  );
}

function VehicleThumb({ photo }: { photo: string | null }) {
  return photo ? (
    <StoredPhoto path={photo} className="h-16 w-16 shrink-0 rounded-2xl border border-zinc-800 object-cover sm:h-20 sm:w-20" alt="" />
  ) : (
    <span className="icon-tile flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl sm:h-20 sm:w-20">
      <Truck className="h-7 w-7" aria-hidden="true" />
    </span>
  );
}

function StateChip({ st }: { st: VehicleState }) {
  const t = useT();
  const [text, tone, Icon] = st.missing.length
    ? [t("Photo due"), "bg-red-500/15 text-red-700", Camera]
    : st.paused
    ? [t("Paused"), "bg-amber-500/15 text-amber-700", Pause]
    : [t("Working"), "bg-orange-500/10 text-orange-700", Timer];
  return (
    <span className={cn("inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold", tone)}>
      <Icon className="h-3.5 w-3.5" aria-hidden="true" /> {text}
    </span>
  );
}

/** The hour photos and the final photo of a vehicle, small, tap to see big */
function HourGallery({ st }: { st: VehicleState }) {
  const t = useT();
  const hours = Object.entries(st.photos).sort((a, b) => Number(a[0]) - Number(b[0]));
  const final = st.finish?.photo;
  if (!hours.length && !final && !st.missing.length) return null;
  return (
    <div className="flex flex-wrap gap-3">
      {hours.map(([n, path]) => (
        <figure key={n} className="space-y-1">
          <StoredPhoto path={path} className="h-16 w-16 rounded-xl border border-zinc-800 object-cover sm:h-20 sm:w-20" alt={t("Hour {n}", { n })} />
          <figcaption className="text-center text-xs font-medium text-zinc-500">{t("Hour {n}", { n })}</figcaption>
        </figure>
      ))}
      {st.missing.map((n) => (
        <div key={`m${n}`} className="space-y-1">
          <span className="flex h-16 w-16 items-center justify-center rounded-xl border-2 border-dashed border-red-500/50 bg-red-500/5 text-red-500 sm:h-20 sm:w-20">
            <Camera className="h-5 w-5" aria-hidden="true" />
          </span>
          <p className="text-center text-xs font-medium text-red-600">{t("Hour {n}", { n })}</p>
        </div>
      ))}
      {final && (
        <figure className="space-y-1">
          <StoredPhoto path={final} className="h-16 w-16 rounded-xl border border-emerald-500/60 object-cover sm:h-20 sm:w-20" alt={t("Final photo")} />
          <figcaption className="text-center text-xs font-medium text-zinc-500">{t("Final photo")}</figcaption>
        </figure>
      )}
    </div>
  );
}

/** Hour photo / Finish work (photo + remark) / Mark paid, one popup; the token is made once so a double tap saves once */
function ActionDialog({ dialog, onClose, onDone }: { dialog: Dialog; onClose: () => void; onDone: () => Promise<void> }) {
  const t = useT();
  const token = useRef(newClientToken());
  const [photo, setPhoto] = useState("");
  const [remark, setRemark] = useState("");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(today);
  const [how, setHow] = useState<string>(BILL_PAY_MODES[0]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { kind, row, state } = dialog;
  const block = state.missing[0];
  const title = kind === "hour" ? t("Photo due for hour {n}", { n: block }) : kind === "finish" ? t("Finish work") : t("Mark paid");

  async function save() {
    if (busy) return;
    if (kind !== "paid" && !photo) return setError(kind === "hour" ? "Take the photo again" : "Take the final photo");
    setBusy(true);
    setError(null);
    try {
      const res: any =
        kind === "hour"
          ? await callGate("addVehicleHourPhoto", [row.id, block, photo, token.current])
          : kind === "finish"
          ? await callGate("finishVehicleWork", [row.id, photo, remark.trim(), token.current])
          : await callGate("markVehiclePaid", [row.id, { amount, mode: how, date, remark: remark.trim() }, token.current]);
      if (res?.error) setError(res.error);
      else {
        await onDone();
        return;
      }
    } catch {
      setError("Could not save. Please try again.");
    }
    setBusy(false);
  }

  return (
    <Modal open onClose={busy ? () => {} : onClose} title={title}>
      <div className="space-y-4">
        <p className="break-words text-base font-semibold text-zinc-100">{[row.number ?? row.details, row.workArea].filter(Boolean).join(" · ")}</p>
        {kind !== "paid" && (
          <div className="mx-auto w-full max-w-xs">
            <PhotoInput id="vehicle-action-photo" value={photo} onChange={setPhoto} registerKey={VEHICLE_BOOK} label={kind === "hour" ? t("Vehicle photo") : t("Final photo")} required />
          </div>
        )}
        {kind === "paid" && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <label className="block space-y-1.5">
              <span className="text-sm font-bold text-zinc-100">{t("Amount (₹)")}</span>
              <input type="text" inputMode="numeric" pattern="[0-9]*" autoComplete="off" value={amount} onChange={(e) => setAmount(e.target.value.replace(/\D/g, "").slice(0, 10))} className={FIELD} />
            </label>
            <label className="block space-y-1.5">
              <span className="text-sm font-bold text-zinc-100">{t("Paid on")}</span>
              <input type="date" value={date} max={today()} onChange={(e) => setDate(e.target.value)} className={FIELD} />
            </label>
            <label className="block space-y-1.5">
              <span className="text-sm font-bold text-zinc-100">{t("Mode")}</span>
              <select value={how} onChange={(e) => setHow(e.target.value)} className={FIELD}>
                {BILL_PAY_MODES.map((o) => (
                  <option key={o} value={o}>{t(o)}</option>
                ))}
              </select>
            </label>
          </div>
        )}
        {kind !== "hour" && (
          <label className="block space-y-1.5">
            <span className="text-sm font-bold text-zinc-100">
              {t("Remark")} <span className="font-medium text-zinc-500">({t("optional")})</span>
            </span>
            <textarea value={remark} rows={2} maxLength={300} onChange={(e) => setRemark(e.target.value)} className={cn(FIELD, "h-auto min-h-[72px] resize-none py-3")} />
          </label>
        )}
        {error && <p role="alert" className="rounded-xl border-2 border-red-500 bg-red-50 px-3 py-2 text-base font-bold text-red-700">{registerMessage(t, error)}</p>}
        <div className="grid grid-cols-2 gap-2">
          <Button variant="outline" className="h-12" disabled={busy} onClick={onClose}>{t("Cancel")}</Button>
          <Button variant="success" className="h-12" disabled={busy} onClick={save}>
            {busy ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> : <CheckCircle2 className="h-5 w-5" aria-hidden="true" />} {t("Save")}
          </Button>
        </div>
      </div>
    </Modal>
  );
}

/** One labelled value of a finished vehicle row */
function VCell({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs font-medium text-zinc-500">{label}</dt>
      <dd className="mt-0.5 break-words text-sm font-semibold text-zinc-100">{value}</dd>
    </div>
  );
}
