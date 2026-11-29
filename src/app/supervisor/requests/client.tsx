"use client";

import { useEffect, useRef, useState } from "react";
import { ClipboardCheck } from "lucide-react";
import { Banner } from "@/components/ui/banner";
import { SearchBox } from "@/components/ui/search-box";
import { SlideTabs } from "@/components/ui/slide-tabs";
import { RequestPopup, RequestRow, RequestRowsPlaceholder } from "@/components/requests/request-row";
import { DashboardSkeleton } from "@/components/ui/dashboard-skeleton";
import { useAppStore } from "@/stores/app-store";
import { PagerBar } from "@/components/ui/pager-bar";
import type { getSupervisorRequests } from "@/server/actions/executive";
import { callGate } from "@/lib/gate-call";
import { useDebounced, usePagedList } from "@/hooks/use-paged-list";

type StatusTab = "PENDING" | "APPROVED" | "REJECTED" | "ALL";
type WhoTab = "ALL" | "STUDENTS" | "FACULTY";

const PAGE_SIZE = 20;

type RequestsPage = Awaited<ReturnType<typeof getSupervisorRequests>>;

export function SupervisorRequestsClient() {
  const [statusTab, setStatusTab] = useState<StatusTab>("PENDING");
  const [whoTab, setWhoTab] = useState<WhoTab>("ALL");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  // The request opened in the pop-up
  const [openReq, setOpenReq] = useState<any | null>(null);

  // One page at a time from the server (filters and search run in the database);
  // a page seen before shows at once, the last one stays on screen while the next loads
  const q = useDebounced(search);
  const params = { page, pageSize: PAGE_SIZE, status: statusTab, who: whoTab, q };
  const list = usePagedList<RequestsPage>("sup-requests", params, () => callGate("getSupervisorRequests", [params], 20_000));

  // Kept as current as before: when the dashboard data refreshes (every few
  // minutes while visible, on returning to the tab), the page on screen does too.
  // No extra timer: it follows the refresh that already runs.
  const lastSyncAt = useAppStore((s) => s.lastSyncAt);
  const seenSync = useRef(lastSyncAt);
  const reloadAll = list.reloadAll;
  useEffect(() => {
    if (lastSyncAt === seenSync.current) return;
    seenSync.current = lastSyncAt;
    void reloadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lastSyncAt]);

  const counts = list.data?.counts ?? { PENDING: 0, APPROVED: 0, REJECTED: 0, ALL: 0 };
  const pageItems: any[] = list.data?.rows ?? [];
  const total = list.data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);

  if (!list.data && !list.error) return <DashboardSkeleton />;

  const tabBtn = (active: boolean) =>
    `inline-flex items-center gap-1.5 text-xs font-medium px-3.5 py-1.5 rounded-full transition-colors whitespace-nowrap ${
      active ? "bg-zinc-900 text-zinc-100 shadow-card" : "text-zinc-500 hover:text-zinc-200"
    }`;

  return (
    <div className="mx-auto w-full max-w-7xl space-y-5 pb-28">
      <h1 className="text-2xl font-light tracking-tight text-zinc-100 sm:text-3xl">Requests</h1>

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <SlideTabs
          label="Status"
          value={statusTab}
          onChange={(v) => {
            setStatusTab(v);
            setPage(1);
          }}
          options={[
            { id: "PENDING", label: "Pending", count: counts.PENDING },
            { id: "APPROVED", label: "Approved", count: counts.APPROVED },
            { id: "REJECTED", label: "Rejected", count: counts.REJECTED },
            { id: "ALL", label: "All", count: counts.ALL },
          ]}
          className="w-full sm:w-[480px]"
        />
        <SlideTabs
          label="Whose passes"
          value={whoTab}
          onChange={(v) => {
            setWhoTab(v);
            setPage(1);
          }}
          options={[
            { id: "ALL", label: "All" },
            { id: "STUDENTS", label: "Students" },
            { id: "FACULTY", label: "Faculty" },
          ]}
          className="w-full sm:w-[300px]"
        />
        <div className="min-w-0 flex-1">
          <SearchBox
            value={search}
            onChange={(v) => {
              setSearch(v);
              setPage(1);
            }}
            placeholder="Search name, roll, employee ID…"
          />
        </div>
      </div>

      {list.error && (
        <Banner
          tone="error"
          action={
            <button type="button" onClick={() => void list.reload()} className="h-11 rounded-full px-4 text-sm font-semibold text-orange-600">
              Try again
            </button>
          }
        >
          {list.error}
        </Banner>
      )}

      <div className={list.busy ? "opacity-70 transition-opacity" : "transition-opacity"}>
        {!list.data && !list.error ? (
          <RequestRowsPlaceholder />
        ) : pageItems.length === 0 ? (
          <div className="glass-card flex flex-col items-center gap-3 rounded-3xl px-5 py-12 text-center">
            <span className="icon-tile flex h-14 w-14 items-center justify-center rounded-2xl">
              <ClipboardCheck className="h-7 w-7" aria-hidden="true" />
            </span>
            <p className="text-base font-semibold text-zinc-100">No requests here</p>
          </div>
        ) : (
          <ul className="space-y-2.5">
            {pageItems.map((r) => (
              <RequestRow key={r.id} req={r} onOpen={setOpenReq} />
            ))}
          </ul>
        )}
      </div>

      <PagerBar page={currentPage} pageSize={PAGE_SIZE} total={total} onPageChange={setPage} itemLabel="requests" />

      {/* View only: every detail of the pass */}
      <RequestPopup req={openReq} onClose={() => setOpenReq(null)} />
    </div>
  );
}
