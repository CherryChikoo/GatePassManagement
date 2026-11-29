"use client";

import { useEffect, useRef, useState } from "react";
import { CalendarDays, ChevronRight, Clock, FileText, History, LogIn, LogOut, MapPin, UserRound } from "lucide-react";
import { prefetchPassDetails } from "@/components/passes/pass-full-details";
import { useT } from "@/components/providers/language-provider";
import { Banner } from "@/components/ui/banner";
import { PagerBar } from "@/components/ui/pager-bar";
import { StatusBadge } from "@/components/ui/primitives";
import { SearchBox, ToolbarDate, scrollListIntoView } from "@/components/ui/search-box";
import { ViewingDay } from "@/components/ui/viewing-day";
import { callList } from "@/lib/gate-call";
import { useDebounced, usePagedList } from "@/hooks/use-paged-list";
import { facultyRequestTypeLabel } from "@/lib/registers/definitions";
import { istDateString } from "@/lib/time/ist";
import { useAppStore } from "@/stores/app-store";
import { cn, formatDateTime } from "@/lib/utils";
import { Cell, approverText, passDates, type FacultyApproverOptions } from "./parts";

type Tab = "ALL" | "APPROVED" | "PENDING" | "REJECTED" | "EXPIRED" | "CANCELLED";
type Kind = "" | "EXIT" | "ENTRY";
const PAGE_SIZE = 10;
const NO_ROWS: any[] = [];
type PassesPage = { rows?: any[]; total?: number; page?: number; counts?: Record<Tab, number>; error?: string };
const NO_COUNTS: Record<Tab, number> = { ALL: 0, APPROVED: 0, PENDING: 0, REJECTED: 0, EXPIRED: 0, CANCELLED: 0 };

/**
 * Pass history: every pass of the signed-in faculty member, today and earlier.
 * Newest first, paged on the server, with outcome / type / day / search filters
 * (the counts follow the filters). Tapping a row opens the full details. The page
 * reloads on the live "requests" ping and whenever the person's own pass data
 * changes (approved, rejected, scanned): no polling.
 */
export function PassHistory({ pinnedId, onOpen }: { pinnedId: string | null; onOpen: (pass: any) => void }) {
  const t = useT();
  const options = useAppStore((s) => s.data.approverOptions) as FacultyApproverOptions | undefined;
  const myPasses = useAppStore((s) => s.data.myPasses) as any[] | undefined;
  // "Today" follows the clock: recomputed when the screen comes back (e.g. left open past midnight)
  const [today, setToday] = useState(() => istDateString());
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === "visible") setToday(istDateString());
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, []);
  const [tab, setTab] = useState<Tab>("ALL");
  const [kind, setKind] = useState<Kind>("");
  // "" = all dates (default)
  const [date, setDate] = useState("");
  const [search, setSearch] = useState("");
  const q = useDebounced(search, 350).slice(0, 100);
  const [page, setPage] = useState(1);
  const listRef = useRef<HTMLDivElement>(null);

  const params = { tab, kind, q, date, page, pageSize: PAGE_SIZE, excludeId: pinnedId ?? undefined };
  const list = usePagedList<PassesPage>("faculty-pass-history", params, () => callList("getMyFacultyPasses", [params], 20_000) as Promise<PassesPage>, ["requests"]);

  // My own pass data changed (live ping, store refresh): the list follows
  const sig = (myPasses ?? []).map((p: any) => `${p.id}:${p.status}:${p.movements?.length ?? 0}`).join("|");
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    void list.reloadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sig]);

  const counts = list.data?.counts ?? NO_COUNTS;
  const rows = list.data?.rows ?? NO_ROWS;
  const loading = !list.data && !list.error;
  const filtered = !!(date || q || kind || tab !== "ALL");

  const FILTERS: { id: Tab; label: string }[] = [
    { id: "ALL", label: t("All") },
    { id: "APPROVED", label: t("Approved") },
    { id: "PENDING", label: t("Pending") },
    { id: "REJECTED", label: t("Rejected") },
    { id: "EXPIRED", label: t("Expired") },
    { id: "CANCELLED", label: t("Cancelled") },
  ];
  const KINDS: { id: Kind; label: string }[] = [
    { id: "", label: t("All types") },
    { id: "EXIT", label: t("Going out") },
    { id: "ENTRY", label: t("Coming in") },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 md:flex-row md:items-center">
        <SearchBox
          value={search}
          onChange={(v) => {
            setSearch(v);
            setPage(1);
          }}
          placeholder={t("Search purpose or destination…")}
        />
        <ToolbarDate
          value={date}
          max={today}
          allowAll
          onChange={(v) => {
            setDate(v);
            setPage(1);
          }}
        />
      </div>

      <ViewingDay
        date={date}
        today={today}
        onToday={() => {
          setDate(today);
          setPage(1);
        }}
      />

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        {/* Outcome, with how many passes each holds under the other filters */}
        <div className="-mx-4 overflow-x-auto px-4 scrollbar-none lg:mx-0 lg:px-0" role="tablist" aria-label={t("Status")}>
          <div className="flex w-max gap-2">
            {FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                role="tab"
                aria-selected={tab === f.id}
                onClick={() => {
                  setTab(f.id);
                  setPage(1);
                }}
                className={cn(
                  "inline-flex h-11 shrink-0 items-center gap-2 whitespace-nowrap rounded-full border px-4 text-sm font-semibold transition-[filter,transform] active:scale-[0.98]",
                  tab === f.id
                    ? "border-transparent bg-gradient-to-b from-[#ff6a55] to-[#d23420] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_10px_20px_-12px_rgba(210,52,32,0.7)]"
                    : "border-orange-500/15 bg-white text-zinc-300 hover:border-orange-500/35"
                )}
              >
                {f.label}
                <span className={cn("min-w-6 rounded-full px-1.5 py-px text-center text-[12px] tabular-nums", tab === f.id ? "bg-white/25 text-white" : "bg-orange-500/10 text-orange-700")}>{counts[f.id]}</span>
              </button>
            ))}
          </div>
        </div>
        {/* Going out / Coming in */}
        <div role="group" aria-label={t("Type")} className="relative isolate grid w-full grid-cols-3 gap-1 rounded-full border border-orange-500/15 bg-white p-1 shadow-[inset_0_1px_2px_rgba(16,24,40,0.06)] lg:w-[400px]">
          <span
            aria-hidden="true"
            className="pointer-events-none absolute bottom-1 left-1 top-1 -z-10 w-[calc((100%-16px)/3)] rounded-full bg-gradient-to-b from-[#ff6a55] to-[#d23420] shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_8px_18px_-10px_rgba(210,52,32,0.7)] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
            style={{ transform: `translateX(calc(${KINDS.findIndex((k) => k.id === kind)} * (100% + 4px)))` }}
          />
          {KINDS.map((k) => (
            <button
              key={k.id || "ALL"}
              type="button"
              aria-pressed={kind === k.id}
              onClick={() => {
                setKind(k.id);
                setPage(1);
              }}
              className={cn("h-10 min-w-0 truncate rounded-full px-2 text-sm font-semibold transition-colors", kind === k.id ? "text-white" : "text-zinc-400 hover:text-zinc-100")}
            >
              {k.label}
            </button>
          ))}
        </div>
      </div>

      {list.error && (
        <Banner
          tone="error"
          action={
            <button type="button" onClick={() => void list.reload()} className="h-11 rounded-full px-4 text-sm font-semibold text-orange-600">
              {t("Try again")}
            </button>
          }
        >
          {t(list.error)}
        </Banner>
      )}

      <div ref={listRef} className={cn("transition-opacity", list.busy && list.data && "opacity-60")}>
        {loading ? (
          <ul className="space-y-3" aria-hidden="true">
            {[0, 1, 2].map((i) => (
              <li key={i} className="glass-card h-[212px] rounded-3xl p-4 sm:h-[176px] sm:p-5">
                <div className="flex items-center gap-3">
                  <span className="h-11 w-11 rounded-2xl bg-zinc-950" />
                  <span className="h-5 w-40 rounded-lg bg-zinc-950" />
                </div>
                <div className="mt-4 grid grid-cols-2 gap-2 lg:grid-cols-4">
                  {[0, 1, 2, 3].map((j) => (
                    <span key={j} className="h-[62px] rounded-2xl bg-zinc-950" />
                  ))}
                </div>
              </li>
            ))}
          </ul>
        ) : rows.length === 0 && !list.error ? (
          <p className="glass-card flex items-center justify-center gap-2.5 rounded-3xl px-5 py-10 text-center text-base font-medium text-zinc-400">
            <History className="h-5 w-5 text-orange-500" aria-hidden="true" />
            {filtered ? t("No passes match these filters.") : t("You have not requested any passes yet.")}
          </p>
        ) : (
          <ul className="space-y-3">
            {rows.map((p: any) => {
              const exit = (p.movements ?? []).find((m: any) => m.type === "EXIT");
              const back = (p.movements ?? []).find((m: any) => m.type === "ENTRY");
              const reqType = facultyRequestTypeLabel(p.requestType);
              return (
                <li key={p.id}>
                  <button
                    type="button"
                    onPointerDown={() => prefetchPassDetails(p.id)}
                    onClick={() => onOpen(p)}
                    className="glass-card group block w-full rounded-3xl p-4 text-left transition-transform duration-200 active:scale-[0.99] sm:p-5"
                  >
                    <span className="flex items-start gap-3 sm:gap-4">
                      <span className="icon-tile flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl">
                        {p.type === "ENTRY" ? <LogIn className="h-5 w-5" aria-hidden="true" /> : <LogOut className="h-5 w-5" aria-hidden="true" />}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block break-words text-[17px] font-semibold leading-snug text-zinc-100">{reqType || p.purpose}</span>
                        <span className="mt-0.5 block text-[13px] font-medium text-zinc-500">{p.type === "ENTRY" ? t("Coming in") : t("Going out")}</span>
                      </span>
                      <span className="flex shrink-0 items-center gap-1.5">
                        <StatusBadge status={p.status} by="faculty" />
                        <ChevronRight className="h-5 w-5 text-orange-500 transition-transform duration-200 group-hover:translate-x-0.5" aria-hidden="true" />
                      </span>
                    </span>
                    <dl className="mt-4 grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-4">
                      <Cell icon={<CalendarDays />} label={t("Date")} value={passDates(p)} />
                      <Cell icon={<Clock />} label={t("Requested")} value={p.createdAt ? formatDateTime(p.createdAt) : "—"} />
                      <Cell icon={<UserRound />} label={t("Approver")} value={approverText(p, options, t)} />
                      <Cell icon={<FileText />} label={t("Reason")} value={p.purpose} />
                      {p.destination && <Cell icon={<MapPin />} label={t("Destination")} value={p.destination} />}
                      {exit && <Cell icon={<LogOut />} label={t("Left campus")} value={formatDateTime(exit.createdAt)} />}
                      {back && <Cell icon={<LogIn />} label={t("Came back")} value={formatDateTime(back.createdAt)} />}
                    </dl>
                    {p.rejectionReason && <span className="mt-3 block break-words rounded-2xl bg-red-500/[0.07] px-4 py-2.5 text-[14px] font-semibold text-red-700">{p.rejectionReason}</span>}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <PagerBar
        page={list.data?.page ?? page}
        pageSize={PAGE_SIZE}
        total={list.data?.total ?? 0}
        onPageChange={(p) => {
          setPage(p);
          scrollListIntoView(listRef.current);
        }}
        itemLabel={t("passes")}
      />
    </div>
  );
}
