"use client";

import { useEffect, useState } from "react";
import { BedDouble, CalendarDays, Check, CheckCircle2, Inbox, LogIn, LogOut, MapPin, Phone, XCircle, Zap } from "lucide-react";

import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Banner } from "@/components/ui/banner";
import { Modal, Textarea, EmptyState } from "@/components/ui/primitives";
import { PagerBar } from "@/components/ui/pager-bar";
import { dt } from "@/components/ui/data-table";
import { callList } from "@/lib/gate-call";
import { usePagedList } from "@/hooks/use-paged-list";
import { useAppStore } from "@/stores/app-store";
import { handleMentorDecision } from "@/server/actions/approvals";
import { formatDate, formatDateTime, formatTime, cn } from "@/lib/utils";
import type { MentorRequestItem } from "@/lib/permissions/mentor-types";

/** What each kind of request is called, with its icon */
export const MENTOR_KIND: Record<MentorRequestItem["kind"], { label: string; Icon: typeof LogOut }> = {
  EXIT: { label: "Going out", Icon: LogOut },
  ENTRY: { label: "Coming in", Icon: LogIn },
  HOSTEL: { label: "To hostel", Icon: BedDouble },
};

/** The coral "Short notice" tag (coming in, asked less than an hour ahead) */
export function ShortNoticeTag({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-orange-500/40 bg-orange-500/10 px-2.5 py-0.5 text-xs font-bold text-[#b4412c]",
        className
      )}
    >
      <Zap className="h-3.5 w-3.5" aria-hidden="true" />
      Short notice
    </span>
  );
}

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");
}

function whenText(r: MentorRequestItem) {
  const day = formatDate(r.exitDate);
  if (r.kind === "ENTRY") return r.expectedExit ? `${day} · arriving ${formatTime(r.expectedExit)}` : day;
  const out = r.expectedExit ? `${day} · ${formatTime(r.expectedExit)}` : day;
  return r.expectedReturn ? `${out} to ${formatTime(r.expectedReturn)}` : out;
}

function studentLine(r: MentorRequestItem) {
  const s = r.student;
  const parts: string[] = [];
  if (s.year) parts.push(`Year ${s.year}`);
  if (s.section) parts.push(`Sec ${s.section}`);
  if (s.department) parts.push(s.department);
  return parts.join(" · ");
}

function kindOf(r: MentorRequestItem) {
  return MENTOR_KIND[r.kind] ?? MENTOR_KIND.EXIT;
}

/** One request waiting for the mentor: who, what, when, parents to call, then Approve / Reject */
export function MentorRequestCard({
  item,
  busy,
  onApprove,
  onReject,
  compact = false,
}: {
  item: MentorRequestItem;
  busy: boolean;
  onApprove: (item: MentorRequestItem) => void;
  onReject: (item: MentorRequestItem) => void;
  compact?: boolean;
}) {
  const [informed, setInformed] = useState(false);
  const s = item.student;
  const { label, Icon } = kindOf(item);
  return (
    <Card className="relative overflow-hidden border-orange-500/20">
      <span className="absolute inset-y-0 left-0 w-1.5 bg-gradient-to-b from-[#ff6a55] to-[#d23420]" aria-hidden="true" />
      <div className={cn("space-y-4 pl-6 pr-4 sm:pr-6", compact ? "py-4" : "py-5")}>
        <div className="flex flex-wrap items-start gap-3">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-b from-[#fff6f3] to-[#ffefe9] text-base font-bold text-[#b4412c] ring-1 ring-orange-500/20">
            {initials(s.name) || "?"}
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <h3 className="break-words text-lg font-semibold leading-tight text-zinc-100">{s.name}</h3>
              <span className={dt.chip}>{s.roll}</span>
            </div>
            <p className="mt-1 text-sm font-medium text-zinc-400">
              {[studentLine(item), s.studentType === "HOSTELLER" ? "Hosteller" : "Day scholar"].filter(Boolean).join(" · ")}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-orange-500/30 bg-white px-3 py-1 text-sm font-bold text-[#b4412c]">
              <Icon className="h-4 w-4" aria-hidden="true" />
              {label}
            </span>
            {item.shortNotice && <ShortNoticeTag />}
          </div>
        </div>

        <div className="grid gap-2 sm:grid-cols-2">
          <div className="flex items-start gap-2 rounded-2xl bg-orange-500/[0.06] px-3 py-2.5">
            <CalendarDays className="mt-0.5 h-4 w-4 shrink-0 text-[#b4412c]" aria-hidden="true" />
            <span className="text-[15px] font-semibold text-zinc-100">{whenText(item)}</span>
          </div>
          {item.destination && (
            <div className="flex items-start gap-2 rounded-2xl bg-orange-500/[0.06] px-3 py-2.5">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#b4412c]" aria-hidden="true" />
              <span className="break-words text-[15px] font-semibold text-zinc-100">{item.destination}</span>
            </div>
          )}
        </div>
        <p className="break-words text-[15px] leading-relaxed text-zinc-300">
          <span className="font-bold text-zinc-100">Purpose: </span>
          {item.purpose}
        </p>

        <div>
          <p className="mb-1.5 text-[11px] font-bold uppercase tracking-[0.1em] text-[#b4412c]">Call the parents</p>
          {s.parents.length === 0 ? (
            <p className="text-sm font-medium text-zinc-400">No parent phone number on file.</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {s.parents.map((p, i) => (
                <a
                  key={`${p.phone}-${i}`}
                  href={`tel:${p.phone}`}
                  className="inline-flex min-h-11 items-center gap-2 rounded-full border border-orange-500/30 bg-white px-4 text-sm font-semibold text-zinc-100 shadow-[inset_0_1px_0_#ffffff,0_6px_16px_-12px_rgba(207,62,37,0.45)] transition-colors hover:border-orange-500/50 hover:bg-orange-500/[0.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500"
                >
                  <Phone className="h-4 w-4 text-[#d23420]" aria-hidden="true" />
                  <span className="min-w-0">
                    <span className="text-zinc-400">{p.name ? `${p.label} · ${p.name}` : p.label}</span> <span className="tabular-nums">{p.phone}</span>
                  </span>
                </a>
              ))}
            </div>
          )}
        </div>

        {item.hodName && <p className="text-sm font-medium text-zinc-400">Goes next to {item.hodName} (HOD)</p>}

        <div className="space-y-3 border-t border-zinc-800/80 pt-4">
          <label
            className={cn(
              "flex min-h-12 cursor-pointer select-none items-center gap-3 rounded-2xl border px-3.5 py-2 transition-colors",
              informed ? "border-orange-500/50 bg-orange-500/[0.08]" : "border-zinc-800 bg-white hover:border-orange-500/30"
            )}
          >
            <input
              type="checkbox"
              checked={informed}
              onChange={(e) => setInformed(e.target.checked)}
              disabled={busy}
              className="h-6 w-6 shrink-0 cursor-pointer accent-[#d23420]"
            />
            <span className="text-[15px] font-semibold text-zinc-100">I have informed the parents</span>
          </label>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button size="lg" className="flex-1" disabled={!informed || busy} onClick={() => onApprove(item)}>
              <CheckCircle2 className="h-5 w-5" />
              Approve
            </Button>
            <Button
              size="lg"
              variant="outline"
              className="flex-1 border-red-500/30 text-red-600 hover:border-red-500/50 hover:bg-red-500/10"
              disabled={busy}
              onClick={() => onReject(item)}
            >
              <XCircle className="h-5 w-5" />
              Reject
            </Button>
          </div>
        </div>
      </div>
    </Card>
  );
}

/** One decided request, compact: what was decided, when, and what the HOD did */
export function MentorDoneRow({ item }: { item: MentorRequestItem }) {
  const { label, Icon } = kindOf(item);
  const rejected = item.mentorStatus !== "APPROVED";
  const decidedAt = rejected ? item.rejectedAt : item.mentorApprovedAt;
  let hod = "";
  if (!rejected) {
    if (item.status === "APPROVED" || item.status === "COMPLETED" || item.status === "EXITED") hod = "HOD approved";
    else if (item.status === "REJECTED") hod = "HOD rejected";
    else if (item.status === "CANCELLED" || item.status === "EXPIRED") hod = item.status === "CANCELLED" ? "Cancelled" : "Expired";
    else hod = "Waiting for the HOD";
  }
  return (
    <div className={dt.mobileRow}>
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-orange-500/10 text-[#b4412c]">
        <Icon className="h-5 w-5" aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="break-words text-[15px] font-semibold text-zinc-100">{item.student.name}</span>
          <span className={dt.chip}>{item.student.roll}</span>
          {item.shortNotice && <ShortNoticeTag />}
        </div>
        <p className="mt-0.5 break-words text-sm text-zinc-400">
          {label} · {whenText(item)}
        </p>
        <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-semibold text-zinc-200">
          {rejected ? (
            <span className="inline-flex items-center gap-1 text-red-600">
              <XCircle className="h-4 w-4" aria-hidden="true" />
              You rejected{item.rejectionReason ? `: ${item.rejectionReason}` : ""}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-[#b4412c]">
              <Check className="h-4 w-4" aria-hidden="true" />
              You approved · parents informed
            </span>
          )}
          {decidedAt && <span className="font-medium text-zinc-400">{formatDateTime(decidedAt)}</span>}
        </p>
        {hod && <p className="mt-0.5 text-sm font-medium text-zinc-400">{hod}</p>}
      </div>
    </div>
  );
}

const PAGE_SIZE = 20;
const NONE: MentorRequestItem[] = [];

/**
 * The mentor's list (one tab) with its own actions, optimistic updates and error banner.
 * The page uses it for both tabs; the HOD page shows PENDING only (`hideWhenEmpty`).
 * Reloads on the live "requests" ping (no polling).
 */
export function MentorRequestsList({
  tab,
  compact = false,
  hideWhenEmpty = false,
  heading,
  onCount,
}: {
  tab: "PENDING" | "DONE";
  compact?: boolean;
  hideWhenEmpty?: boolean;
  /** Shown above the list, only while the list itself shows */
  heading?: React.ReactNode;
  onCount?: (pending: number) => void;
}) {
  const [page, setPage] = useState(1);
  const [gone, setGone] = useState<Record<string, true>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [rejecting, setRejecting] = useState<MentorRequestItem | null>(null);
  const [reason, setReason] = useState("");

  const list = usePagedList<any>("mentor-requests", { tab, page }, () => callList("getMentorRequests", [tab, page], 20_000), ["requests"]);
  const data = list.data && !("error" in list.data) ? list.data : null;
  const loadError = list.error ?? (list.data && "error" in list.data ? String(list.data.error) : null);

  const items: MentorRequestItem[] = ((data?.items as MentorRequestItem[] | undefined) ?? NONE).filter((i) => !gone[i.id]);
  const pending = Math.max(0, (data?.pending ?? 0) - (tab === "PENDING" ? Object.keys(gone).length : 0));
  // Tell the page the count (for its tab label)
  const known = !!data;
  useEffect(() => {
    if (known) onCount?.(pending);
  }, [known, pending, onCount]);

  async function decide(item: MentorRequestItem, action: "APPROVE" | "REJECT", why?: string) {
    setBusyId(item.id);
    setGone((g) => ({ ...g, [item.id]: true }));
    setNotice(null);
    try {
      const res = await handleMentorDecision(item.id, action, action === "APPROVE" ? { parentsInformed: true } : { reason: why });
      if (res && "error" in res && res.error) {
        setGone((g) => {
          const n = { ...g };
          delete n[item.id];
          return n;
        });
        setNotice(res.error);
      } else {
        useAppStore.getState().refresh(true);
        await list.reloadAll();
        setGone((g) => {
          const n = { ...g };
          delete n[item.id];
          return n;
        });
      }
    } catch {
      setGone((g) => {
        const n = { ...g };
        delete n[item.id];
        return n;
      });
      setNotice("Could not save. Check the connection and try again.");
    } finally {
      setBusyId(null);
    }
  }

  function submitReject() {
    if (!rejecting || !reason.trim()) return;
    const item = rejecting;
    const why = reason.trim();
    setRejecting(null);
    setReason("");
    void decide(item, "REJECT", why);
  }

  if (hideWhenEmpty && (!data || items.length === 0) && !notice) return null;

  return (
    <div className="space-y-3">
      {heading}
      {notice && (
        <Banner tone="error" onClose={() => setNotice(null)}>
          {notice}
        </Banner>
      )}
      {!data && !loadError && (
        <div className="space-y-3" aria-busy="true">
          {[0, 1].map((i) => (
            <div key={i} className="h-56 animate-pulse rounded-3xl border border-zinc-800/80 bg-zinc-900" />
          ))}
        </div>
      )}
      {loadError && !data && (
        <Banner
          tone="error"
          action={
            <Button size="sm" variant="outline" onClick={() => void list.reloadAll()}>
              Try again
            </Button>
          }
        >
          Could not load the requests.
        </Banner>
      )}
      {data && items.length === 0 && (
        <Card>
          <EmptyState
            icon={<Inbox className="h-6 w-6" />}
            title={tab === "PENDING" ? "Nothing waiting for you" : "No decisions yet"}
            description={tab === "PENDING" ? "When a student asks for a pass, it shows here for you to approve first." : "Requests you approve or reject will be listed here."}
          />
        </Card>
      )}
      {data && items.length > 0 && tab === "PENDING" && (
        <div className={cn("grid gap-3 sm:gap-4", !compact && items.length > 1 && "xl:grid-cols-2")}>
          {items.map((it) => (
            <MentorRequestCard
              key={it.id}
              item={it}
              compact={compact}
              busy={busyId === it.id}
              onApprove={(i) => void decide(i, "APPROVE")}
              onReject={(i) => {
                setReason("");
                setRejecting(i);
              }}
            />
          ))}
        </div>
      )}
      {data && items.length > 0 && tab === "DONE" && (
        <Card className="overflow-hidden">
          <div className={dt.mobileList}>
            {items.map((it) => (
              <MentorDoneRow key={it.id} item={it} />
            ))}
          </div>
        </Card>
      )}
      {data && (data.total ?? 0) > PAGE_SIZE && <PagerBar page={page} pageSize={data.pageSize ?? PAGE_SIZE} total={data.total} onPageChange={setPage} itemLabel="requests" />}

      <Modal open={!!rejecting} onClose={() => setRejecting(null)} title="Reject request">
        <div className="space-y-5">
          <p className="text-sm leading-relaxed text-zinc-300">
            Tell the student why you are rejecting the request of <span className="font-semibold text-zinc-100">{rejecting?.student.name}</span>.
          </p>
          <Textarea value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason" rows={3} required />
          <div className="flex flex-col-reverse gap-2 border-t border-zinc-800 pt-4 sm:flex-row sm:justify-end sm:gap-3">
            <Button variant="outline" onClick={() => setRejecting(null)} className="w-full sm:w-auto">
              Cancel
            </Button>
            <Button variant="destructive" disabled={!reason.trim()} onClick={submitReject} className="w-full sm:w-auto">
              Reject
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
