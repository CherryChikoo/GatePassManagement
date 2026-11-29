"use client";

import { useState } from "react";
import { BriefcaseBusiness, CalendarDays, Check, ChevronRight, Hourglass, Loader2, LogIn, LogOut, MapPin, UserCheck, UserX, XCircle, CheckCircle2 } from "lucide-react";
import { Modal, StatusBadge, Textarea } from "@/components/ui/primitives";
import { ThemedSelect } from "@/components/ui/themed-select";
import { PassFullDetails, prefetchPassDetails } from "@/components/passes/pass-full-details";
import { ShortNoticeTag } from "@/components/requests/mentor-request-card";
import { dt } from "@/components/ui/data-table";
import { formatDate, formatTime, cn } from "@/lib/utils";
import { delayMinutes, formatDelay, returnDueAt } from "@/lib/passes/return-scan";

/**
 * Pass requests, one look for every approver (HOD, Dean, Warden): a compact
 * premium row, and a pop-up with the full details and the decision at the bottom.
 */

const GRADIENT =
  "bg-gradient-to-b from-[#ff6a55] to-[#d23420] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_10px_20px_-12px_rgba(210,52,32,0.7)] hover:brightness-105";

export function applicantOf(req: any) {
  const faculty = !!req.facultyId;
  return {
    faculty,
    name: (faculty ? req.faculty?.profile?.name : req.student?.profile?.name) || (faculty ? "Faculty member" : "Student"),
    id: (faculty ? req.faculty?.employeeId : req.student?.studentRoll) || null,
    dept: (faculty ? req.faculty?.department : req.student?.department) || null,
  };
}

function initials(name: string) {
  return name
    .replace(/^(dr|prof|mr|mrs|ms)\.?\s+/i, "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("") || "?";
}

/** "29 Nov · 9:15 pm" (+ "to 11:00 pm" for a return time) */
function whenText(req: any) {
  const day = formatDate(req.exitDate);
  const at = req.expectedExit ? ` · ${formatTime(req.expectedExit)}` : "";
  const back = req.expectedReturn ? ` – ${formatTime(req.expectedReturn)}` : "";
  return `${day}${at}${back}`;
}

/** The mentor step in one small tag (student passes) */
export function MentorTag({ req }: { req: any }) {
  if (req.facultyId || !req.mentorStatus) return null;
  const name: string = req.mentor?.profile?.name || "mentor";
  const base = "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset";
  if (req.mentorStatus === "WAITING" && !req.mentorUnavailable)
    return (
      <span className={cn(base, "bg-slate-50 text-slate-700 ring-slate-300/80")}>
        <Hourglass className="h-3.5 w-3.5" aria-hidden="true" /> With mentor · {name}
      </span>
    );
  if (req.mentorStatus === "WAITING")
    return (
      <span className={cn(base, "bg-amber-50 text-amber-800 ring-amber-300/70")}>
        <UserX className="h-3.5 w-3.5" aria-hidden="true" /> Mentor unavailable
      </span>
    );
  if (req.mentorStatus === "APPROVED")
    return (
      <span className={cn(base, "bg-orange-50 text-[#b4412c] ring-orange-300/70")}>
        <UserCheck className="h-3.5 w-3.5" aria-hidden="true" /> Mentor ✓{req.parentsInformedAt ? " · parents informed" : ""}
      </span>
    );
  if (req.mentorStatus === "REJECTED")
    return (
      <span className={cn(base, "bg-red-50 text-red-700 ring-red-300/70")}>
        <UserX className="h-3.5 w-3.5" aria-hidden="true" /> Rejected by mentor
      </span>
    );
  if (req.mentorStatus === "NO_MENTOR")
    return (
      <span className={cn(base, "bg-slate-50 text-slate-700 ring-slate-300/80")}>
        <UserX className="h-3.5 w-3.5" aria-hidden="true" /> No mentor
      </span>
    );
  return null;
}

/** The status as a thin coloured edge on the row's left */
function edgeOf(status: string) {
  if (status === "PENDING") return "before:bg-amber-400";
  if (status === "APPROVED" || status === "EXITED" || status === "COMPLETED") return "before:bg-emerald-500";
  if (status === "REJECTED") return "before:bg-red-500";
  return "before:bg-slate-300";
}

/**
 * One request as aligned columns on wide screens — who · why & where · when · status —
 * and stacked neatly on phones. A thin coloured edge shows the status at a glance.
 * Tapping opens the full-details pop-up.
 */
export function RequestRow({
  req,
  onOpen,
  select,
  muted = false,
}: {
  req: any;
  onOpen: (req: any) => void;
  /** Batch selection (pending requests the approver can decide) */
  select?: { checked: boolean; toggle: () => void };
  /** Not the approver's to decide yet (with the mentor): shown quieter */
  muted?: boolean;
}) {
  const a = applicantOf(req);
  const entry = req.type === "ENTRY";
  const time = req.expectedExit ? formatTime(req.expectedExit) : null;
  const back = req.expectedReturn ? formatTime(req.expectedReturn) : null;
  return (
    <li
      className={cn(
        "glass-card group relative flex items-center gap-3 overflow-hidden rounded-2xl py-3 pl-4 pr-3 transition-shadow duration-200 hover:shadow-[0_14px_30px_-22px_rgba(16,24,40,0.45)] sm:pr-4",
        "before:absolute before:inset-y-0 before:left-0 before:w-1",
        edgeOf(req.status),
        select?.checked && "ring-2 ring-orange-500/50",
        muted && "opacity-75"
      )}
    >
      {select && (
        <button
          type="button"
          role="checkbox"
          aria-checked={select.checked}
          aria-label={`Select ${a.name}`}
          onClick={select.toggle}
          className="-ml-1 flex h-10 w-8 shrink-0 items-center justify-center"
        >
          <span className={cn("flex h-5 w-5 items-center justify-center rounded-md border-2 transition-colors", select.checked ? "border-[#d23420] bg-[#d23420] text-white" : "border-zinc-600 bg-white")}>
            {select.checked && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
          </span>
        </button>
      )}
      <button
        type="button"
        onPointerDown={() => prefetchPassDetails(req.id)}
        onClick={() => onOpen(req)}
        className="grid min-w-0 flex-1 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 text-left lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1.4fr)_minmax(0,0.9fr)_auto]"
      >
        {/* Who */}
        <span className="flex min-w-0 items-center gap-3">
          <span className="icon-tile flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-xs font-semibold tracking-wide">
            {a.faculty ? <BriefcaseBusiness className="h-[18px] w-[18px]" aria-hidden="true" /> : initials(a.name)}
          </span>
          <span className="min-w-0">
            <span className="block truncate text-[15px] font-semibold text-zinc-100">{a.name}</span>
            <span className="mt-0.5 flex min-w-0 items-center gap-1.5">
              {a.id && <span className={cn(dt.chip, "shrink-0")}>{a.id}</span>}
              {a.dept && <span className="truncate text-xs font-medium text-zinc-500">{a.dept}</span>}
            </span>
          </span>
        </span>

        {/* Status (phones: beside the name) */}
        <span className="flex items-center gap-1 justify-self-end lg:order-last">
          {req.status === "PENDING" ? (
            <span className="rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800 ring-1 ring-inset ring-amber-300/70">Pending</span>
          ) : (
            <StatusBadge status={req.status} pass={req} />
          )}
          <ChevronRight className="h-5 w-5 text-orange-500 transition-transform duration-200 group-hover:translate-x-0.5" aria-hidden="true" />
        </span>

        {/* Why and where */}
        <span className="col-span-2 min-w-0 lg:col-span-1">
          <span className="block truncate text-sm font-semibold text-zinc-200">{req.purpose || "—"}</span>
          <span className="mt-0.5 flex min-w-0 flex-wrap items-center gap-1.5">
            {req.destination && (
              <span className="inline-flex min-w-0 items-center gap-1 truncate text-xs font-medium text-zinc-500">
                <MapPin className="h-3.5 w-3.5 shrink-0 text-orange-500" aria-hidden="true" />
                <span className="truncate">{req.destination}</span>
              </span>
            )}
            <MentorTag req={req} />
            {!req.facultyId && req.shortNotice && <ShortNoticeTag />}
            {req.approvalMode === "BOTH" && req.status === "PENDING" && (
              <span className="rounded-full bg-zinc-950 px-2.5 py-0.5 text-xs font-semibold text-zinc-300">{req.hodApprovedAt ? "HOD ✓ · Dean next" : "HOD + Dean"}</span>
            )}
            {/* Still out past the planned return (the return QR keeps working) */}
            {req.status === "EXITED" && !req.qr?.usedForEntry && delayMinutes(returnDueAt(req)) > 0 && (
              <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800 ring-1 ring-inset ring-amber-300/70">
                Delayed return · {formatDelay(delayMinutes(returnDueAt(req)))}
              </span>
            )}
          </span>
        </span>

        {/* When */}
        <span className="col-span-2 flex min-w-0 items-center gap-2 lg:col-span-1 lg:block">
          <span className="inline-flex items-center gap-1.5 text-sm font-semibold tabular-nums text-zinc-100">
            <CalendarDays className="h-3.5 w-3.5 text-zinc-500 lg:hidden" aria-hidden="true" />
            {formatDate(req.exitDate)}
          </span>
          <span className="mt-0.5 flex items-center gap-1.5 text-xs font-medium text-zinc-500 lg:flex">
            <span className="inline-flex items-center gap-1 font-semibold text-[#b4412c]">
              {entry ? <LogIn className="h-3 w-3" aria-hidden="true" /> : <LogOut className="h-3 w-3" aria-hidden="true" />}
              {entry ? "In" : "Out"}
            </span>
            {time && <span className="tabular-nums">{time}{back ? ` – ${back}` : ""}</span>}
          </span>
        </span>
      </button>
    </li>
  );
}

/** Still placeholders the size of the rows (no pulsing) */
export function RequestRowsPlaceholder({ rows = 5 }: { rows?: number }) {
  return (
    <ul className="space-y-2.5" aria-hidden="true">
      {Array.from({ length: rows }).map((_, i) => (
        <li key={i} className="glass-card flex h-[76px] items-center gap-4 rounded-2xl px-4">
          <span className="h-11 w-11 shrink-0 rounded-2xl bg-zinc-950" />
          <span className="flex-1 space-y-2">
            <span className="block h-3.5 w-1/3 rounded-full bg-zinc-950" />
            <span className="block h-3 w-1/2 rounded-full bg-zinc-950" />
          </span>
        </li>
      ))}
    </ul>
  );
}

const EXPIRY_OPTIONS = [
  ["15", "15 minutes"],
  ["30", "30 minutes"],
  ["60", "1 hour"],
  ["120", "2 hours"],
  ["240", "4 hours"],
  ["480", "8 hours"],
  ["720", "Full day"],
] as const;

/**
 * The request in a pop-up: every detail (from the pass details), then the decision.
 * `decide` is undefined when it is not the approver's to decide (shown as a note instead).
 */
export function RequestPopup({
  req,
  onClose,
  decide,
  note,
  withExpiry = true,
}: {
  req: any | null;
  onClose: () => void;
  decide?: { approve: (expiryMinutes: number) => void; reject: (reason: string) => void; busy?: boolean };
  /** Why there are no buttons (e.g. "With the mentor — Dr. X") */
  note?: string | null;
  withExpiry?: boolean;
}) {
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");
  const [expiry, setExpiry] = useState("15");
  const a = req ? applicantOf(req) : null;
  const close = () => {
    setRejecting(false);
    setReason("");
    setExpiry("15");
    onClose();
  };
  return (
    <Modal open={!!req} onClose={close} title={a?.name ?? ""} className="md:max-w-2xl">
      {req && (
        <div className="space-y-5">
          <PassFullDetails permissionId={req.id} preview={req} />

          {note && (
            <p className="flex items-center gap-2 rounded-2xl bg-zinc-950 px-4 py-3 text-[15px] font-semibold text-zinc-300">
              <Hourglass className="h-4 w-4 shrink-0 text-orange-500" aria-hidden="true" />
              {note}
            </p>
          )}

          {decide && !rejecting && (
            <div className="sticky bottom-0 -mx-1 space-y-3 border-t border-zinc-800 bg-inherit px-1 pt-4">
              {withExpiry && (
                <label className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-zinc-300">QR valid from the planned time for</span>
                  <ThemedSelect value={expiry} onChange={(e) => setExpiry(e.target.value)} className="w-full sm:w-44" aria-label="QR valid for">
                    {EXPIRY_OPTIONS.map(([v, l]) => (
                      <option key={v} value={v}>
                        {l}
                      </option>
                    ))}
                  </ThemedSelect>
                </label>
              )}
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  disabled={decide.busy}
                  onClick={() => setRejecting(true)}
                  className="inline-flex h-12 items-center justify-center gap-2 rounded-full border border-red-500/30 bg-white text-[15px] font-semibold text-red-600 transition-colors hover:bg-red-500/[0.06] disabled:opacity-60"
                >
                  <XCircle className="h-5 w-5" aria-hidden="true" /> Reject
                </button>
                <button
                  type="button"
                  disabled={decide.busy}
                  onClick={() => decide.approve(Number(expiry))}
                  className={cn("inline-flex h-12 items-center justify-center gap-2 rounded-full text-[15px] font-semibold transition-[filter,transform] active:scale-[0.98] disabled:opacity-60", GRADIENT)}
                >
                  {decide.busy ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> : <CheckCircle2 className="h-5 w-5" aria-hidden="true" />} Approve
                </button>
              </div>
            </div>
          )}

          {decide && rejecting && (
            <div className="space-y-3 border-t border-zinc-800 pt-4">
              <p className="text-sm font-semibold text-zinc-300">Reason for rejecting</p>
              <Textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={3} autoFocus />
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setRejecting(false)}
                  className="inline-flex h-12 items-center justify-center rounded-full border border-zinc-800 bg-white text-[15px] font-semibold text-zinc-200"
                >
                  Back
                </button>
                <button
                  type="button"
                  disabled={!reason.trim() || decide.busy}
                  onClick={() => decide.reject(reason.trim())}
                  className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-gradient-to-b from-[#f05252] to-[#c81e1e] text-[15px] font-semibold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.3)] disabled:opacity-50"
                >
                  <XCircle className="h-5 w-5" aria-hidden="true" /> Reject
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}
