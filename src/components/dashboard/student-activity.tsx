"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronRight, Clock, History, LogIn, LogOut, MapPin } from "lucide-react";
import { PassFullDetails, prefetchPassDetails } from "@/components/passes/pass-full-details";
import { useT } from "@/components/providers/language-provider";
import { BackButton } from "@/components/ui/back-button";
import { dt } from "@/components/ui/data-table";
import { LoadingPill } from "@/components/ui/loading-pill";
import { Modal, StatusBadge } from "@/components/ui/primitives";
import { PagerBar } from "@/components/ui/pager-bar";
import { SearchBox, ToolbarDate } from "@/components/ui/search-box";
import { ViewingDay } from "@/components/ui/viewing-day";
import { usePendingNavigation } from "@/hooks/use-pending-navigation";
import { scheduledNote } from "@/lib/pass-dates";
import { istDateString } from "@/lib/time/ist";
import { cn, formatDateTime } from "@/lib/utils";

export type ActivityTab = "ALL" | "ENTRIES" | "EXITS";
export type ActivityCounts = { ALL: number; ENTRIES: number; EXITS: number };

/** One pass in an Activity list: a white card with the coral initial tile, name + roll, purpose → destination, kind, time and status. Tapping opens the details. */
export function ActivityRow({ perm, onOpen }: { perm: any; onOpen: (perm: any) => void }) {
  const t = useT();
  const name: string = perm.student?.profile?.name ?? perm.name ?? "—";
  const roll: string | undefined = perm.student?.studentRoll;
  const entry = perm.type === "ENTRY";
  // The real time at the gate when it was scanned, else when it was asked for
  const move = (perm.movements ?? []).find((m: any) => m.type === (entry ? "ENTRY" : "EXIT"));

  return (
    <button
      type="button"
      onPointerDown={() => prefetchPassDetails(perm.id)}
      onClick={() => onOpen(perm)}
      className="glass-card group block w-full rounded-3xl p-4 text-left transition-transform duration-200 active:scale-[0.99] sm:p-5"
    >
      <span className="flex items-start gap-3 sm:gap-4">
        <span className="icon-tile flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-lg font-semibold">{name.charAt(0).toUpperCase()}</span>
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            <span className="min-w-0 break-words text-[17px] font-semibold leading-snug text-zinc-100">{name}</span>
            {roll && <span className={dt.chip}>{roll}</span>}
          </span>
          {(perm.purpose || perm.destination) && (
            <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
              {perm.purpose && <span className="break-words text-[14px] font-semibold text-zinc-300">{perm.purpose}</span>}
              {perm.destination && (
                <span className="inline-flex items-center gap-1 rounded-full bg-zinc-950 px-2.5 py-0.5 text-[13px] font-medium text-zinc-300">
                  <MapPin className="h-3.5 w-3.5 text-orange-500" aria-hidden="true" />
                  {perm.destination}
                </span>
              )}
            </span>
          )}
        </span>
        <span className="flex shrink-0 items-center gap-1.5">
          <StatusBadge status={perm.status} pass={perm} />
          <ChevronRight className="h-5 w-5 text-orange-500 transition-transform duration-200 group-hover:translate-x-0.5" aria-hidden="true" />
        </span>
      </span>
      <span className="mt-3 flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-orange-500/10 px-3 py-1 text-[13px] font-semibold text-orange-700">
          {entry ? <LogIn className="h-3.5 w-3.5" aria-hidden="true" /> : <LogOut className="h-3.5 w-3.5" aria-hidden="true" />}
          {entry ? t("Coming in") : t("Going out")}
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-zinc-950 px-3 py-1 text-[13px] font-semibold text-zinc-300">
          <Clock className="h-3.5 w-3.5 text-orange-500" aria-hidden="true" />
          {move ? `${entry ? t("Came in") : t("Left campus")} ${formatDateTime(move.createdAt)}` : `${t("Requested")} ${formatDateTime(perm.createdAt)}${scheduledNote(perm)}`}
        </span>
      </span>
    </button>
  );
}

/** All / Coming in / Going out with counts; the coral pill slides under the chosen one */
export function KindSwitch({ value, counts, onChange }: { value: ActivityTab; counts: ActivityCounts; onChange: (v: ActivityTab) => void }) {
  const t = useT();
  const items: [ActivityTab, string][] = [
    ["ALL", t("All")],
    ["ENTRIES", t("Coming in")],
    ["EXITS", t("Going out")],
  ];
  const at = items.findIndex(([id]) => id === value);
  return (
    <div role="tablist" aria-label={t("Filter passes")} className="relative isolate grid w-full grid-cols-3 gap-1 rounded-full border border-orange-500/15 bg-white p-1 shadow-[inset_0_1px_2px_rgba(16,24,40,0.06)] sm:w-[380px]">
      <span
        aria-hidden="true"
        className="pointer-events-none absolute bottom-1 left-1 top-1 -z-10 w-[calc((100%-16px)/3)] rounded-full bg-gradient-to-b from-[#ff6a55] to-[#d23420] shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_8px_18px_-10px_rgba(210,52,32,0.7)] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
        style={{ transform: `translateX(calc(${at} * (100% + 4px)))` }}
      />
      {items.map(([id, label]) => (
        <button
          key={id}
          type="button"
          role="tab"
          aria-selected={value === id}
          onClick={() => onChange(id)}
          className={cn("flex h-9 min-w-0 items-center justify-center gap-1.5 rounded-full px-2 text-sm font-semibold transition-colors", value === id ? "text-white" : "text-zinc-400 hover:text-zinc-100")}
        >
          <span className="truncate">{label}</span>
          <span className={cn("rounded-full px-1.5 text-[11px] tabular-nums", value === id ? "bg-white/25 text-white" : "bg-orange-500/10 text-orange-700")}>{counts[id]}</span>
        </button>
      ))}
    </div>
  );
}

/** Still, row-sized placeholders (no pulsing): the same height as the real rows, so nothing jumps */
export function ActivityRowsPlaceholder({ rows = 6 }: { rows?: number }) {
  return (
    <ul className="space-y-3" aria-hidden="true">
      {Array.from({ length: rows }).map((_, i) => (
        <li key={i} className="glass-card rounded-3xl p-4 sm:p-5">
          <div className="flex items-start gap-3 sm:gap-4">
            <span className="h-11 w-11 shrink-0 rounded-2xl bg-zinc-950" />
            <span className="min-w-0 flex-1 space-y-2">
              <span className="block h-5 w-1/2 rounded-lg bg-zinc-950" />
              <span className="block h-4 w-3/4 rounded-lg bg-zinc-950" />
            </span>
            <span className="h-7 w-20 shrink-0 rounded-full bg-zinc-950" />
          </div>
          <div className="mt-3 flex gap-2">
            <span className="h-7 w-28 rounded-full bg-zinc-950" />
            <span className="h-7 w-44 rounded-full bg-zinc-950" />
          </div>
        </li>
      ))}
    </ul>
  );
}

/** The page's loading state (the server shows this while the list loads) */
export function ActivityLoading() {
  return (
    <div className="mx-auto w-full max-w-7xl space-y-5 sm:space-y-6" aria-hidden="true">
      <div className="h-9 w-56 rounded-xl bg-zinc-950" />
      <div className="flex flex-col gap-3 md:flex-row">
        <div className="h-12 w-full rounded-full bg-zinc-950 md:flex-1" />
        <div className="h-12 w-full rounded-full bg-zinc-950 md:w-60" />
      </div>
      <div className="h-[52px] w-full rounded-full bg-zinc-950 md:w-[480px]" />
      <ActivityRowsPlaceholder />
    </div>
  );
}

/**
 * The Activity screen of a login that watches students' passes (Faculty, Warden): search,
 * day (All dates when `allowAll`), All / Coming in / Going out with counts, premium rows,
 * pager. Day, search, tab and page live in the address; the server filters and pages.
 */
export function StudentActivityScreen({
  basePath,
  backHref,
  title,
  permissions,
  total,
  counts,
  currentPage,
  pageSize,
  selectedDate,
  allDates = false,
  allowAll = false,
  search: initialSearch = "",
  tab,
}: {
  basePath: string;
  backHref: string;
  title: string;
  permissions: any[];
  total: number;
  counts: ActivityCounts;
  currentPage: number;
  pageSize: number;
  selectedDate: string;
  allDates?: boolean;
  allowAll?: boolean;
  search?: string;
  tab: ActivityTab;
}) {
  const t = useT();
  const router = useRouter();
  // Day / tab changes reload the list from the server: show progress meanwhile
  const { push: navigate, isPending: navigating } = usePendingNavigation();
  const [selected, setSelected] = useState<any>(null);
  const [search, setSearch] = useState(initialSearch);
  const today = istDateString();

  const buildUrl = (patch: { date?: string; q?: string; tab?: string; page?: number }) => {
    const p = new URLSearchParams();
    p.set("date", patch.date ?? (allDates ? "all" : selectedDate));
    const q = patch.q ?? search.trim();
    if (q) p.set("q", q);
    const tb = patch.tab ?? tab;
    if (tb !== "ALL") p.set("tab", tb);
    if ((patch.page ?? 1) > 1) p.set("page", String(patch.page));
    return `${basePath}?${p.toString()}`;
  };

  // Search runs after the typing stops
  useEffect(() => {
    if (search.trim() === initialSearch) return;
    const id = setTimeout(() => router.replace(buildUrl({ q: search.trim() }), { scroll: false }), 400);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  const shownDate = allDates ? "" : selectedDate;

  return (
    <>
      <LoadingPill active={navigating} />
      <div className="mx-auto w-full max-w-7xl space-y-5 sm:space-y-6">
        <div className="min-w-0">
          <BackButton href={backHref} label={t("Back to Dashboard")} className="-ml-3 mb-2" />
          <h1 className="text-2xl font-light tracking-tight text-zinc-100 sm:text-3xl">{title}</h1>
        </div>

        <div className="flex flex-col gap-3 md:flex-row md:items-center">
          <SearchBox value={search} onChange={setSearch} placeholder={t("Search name or roll…")} />
          <ToolbarDate
            value={shownDate}
            max={today}
            allowAll={allowAll}
            onChange={(v) => navigate(buildUrl({ date: v || (allowAll ? "all" : today) }))}
          />
        </div>

        <ViewingDay date={shownDate} today={today} onToday={() => navigate(buildUrl({ date: today }))} />

        <KindSwitch value={tab} counts={counts} onChange={(v) => navigate(buildUrl({ tab: v }))} />

        {permissions.length === 0 ? (
          <p className="glass-card flex items-center justify-center gap-2.5 rounded-3xl px-5 py-10 text-center text-base font-medium text-zinc-400">
            <History className="h-5 w-5 text-orange-500" aria-hidden="true" />
            {initialSearch || tab !== "ALL" ? t("No passes match this search or filter.") : t("No passes on this day.")}
          </p>
        ) : (
          <ul className={cn("space-y-3 transition-opacity", navigating && "opacity-60")}>
            {permissions.map((perm) => (
              <li key={perm.id}>
                <ActivityRow perm={perm} onOpen={setSelected} />
              </li>
            ))}
          </ul>
        )}

        <PagerBar page={currentPage} pageSize={pageSize} total={total} hrefForPage={(p) => buildUrl({ page: p })} itemLabel={t("records")} />
      </div>

      <Modal open={!!selected} onClose={() => setSelected(null)} className="max-w-2xl" anchor="top" title={t("Permission Details")}>
        {selected && <PassFullDetails permissionId={selected.id} preview={selected} />}
      </Modal>
    </>
  );
}
