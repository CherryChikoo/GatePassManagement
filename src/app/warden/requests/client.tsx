"use client";

import { useState } from "react";

import { handleApproval, batchApproval } from "@/server/actions/approvals";
import { CheckCircle2, ClipboardCheck, Check } from "lucide-react";
import { useAppStore } from "@/stores/app-store";
import { DashboardSkeleton } from "@/components/ui/dashboard-skeleton";
import { TopLoadingBar } from "@/components/ui/top-loading-bar";
import { Banner } from "@/components/ui/banner";
import { SlideTabs } from "@/components/ui/slide-tabs";
import { RequestPopup, RequestRow } from "@/components/requests/request-row";
import { callList } from "@/lib/gate-call";
import { usePagedList } from "@/hooks/use-paged-list";
import { PagerBar } from "@/components/ui/pager-bar";

interface Props {
  user: { name: string; email: string; role: string; profileId: string };
}

type Tab = "ALL" | "PENDING" | "ACCEPTED" | "REJECTED";
const PAGE_SIZE = 20;
/** One page of the queue (getWardenRequests) */
type RequestsPage = {
  rows?: any[];
  total?: number;
  page?: number;
  counts?: Record<Tab, number>;
  error?: string;
};
const NO_ROWS: any[] = [];

export function WardenRequestsClient({ user }: Props) {
  // Result of an approve / reject that needs attention (shown above the list)
  const [notice, setNotice] = useState<{ tone: "error" | "info"; text: string } | null>(null);

  const [activeTab, setActiveTab] = useState<Tab>("PENDING");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [currentPage, setCurrentPage] = useState(1);
  const [processing, setProcessing] = useState<string | null>(null);
  // The request opened in the pop-up
  const [openReq, setOpenReq] = useState<any | null>(null);
  const [batchProcessing, setBatchProcessing] = useState(false);
  // Approved / rejected here, shown at once until the reloaded page arrives
  const [decided, setDecided] = useState<Record<string, { status: string; rejectionReason?: string }>>({});

  // Only the page on screen is downloaded; the tab counts come from the server.
  // A new, cancelled or decided request reloads it at once (live "requests" ping,
  // see StoreHydrator); a page seen before shows at once.
  const params = { tab: activeTab, page: currentPage, pageSize: PAGE_SIZE };
  const list = usePagedList<RequestsPage>("warden-requests", params, () => callList("getWardenRequests", [params], 20_000), ["requests"]);

  const toggleSelect = (id: string) => {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id);
    else if (next.size < 5) next.add(id);
    setSelected(next);
  };

  if (!list.data && !list.error) {
    return <DashboardSkeleton />;
  }

  const counts: Record<Tab, number> = list.data?.counts ?? { ALL: 0, PENDING: 0, ACCEPTED: 0, REJECTED: 0 };
  const total = list.data?.total ?? 0;
  const shownPage = list.data?.page ?? currentPage;
  const filteredRequests: any[] = (list.data?.rows ?? NO_ROWS).map((r: any) => (decided[r.id] ? { ...r, ...decided[r.id] } : r));

  const pendingItems = filteredRequests.filter((r: any) => r.status === "PENDING");

  const selectAll = () => {
    if (selected.size === Math.min(pendingItems.length, 5)) {
      setSelected(new Set());
    } else {
      setSelected(new Set(pendingItems.slice(0, 5).map((r: any) => r.id)));
    }
  };

  /** Shown as decided at once; the queue (and the dashboard counts) reload from the server */
  function markDecided(ids: string[], change: { status: string; rejectionReason?: string }) {
    setDecided((d) => ({ ...d, ...Object.fromEntries(ids.map((id) => [id, change])) }));
  }
  function forget(ids: string[]) {
    setDecided((d) => {
      const next = { ...d };
      for (const id of ids) delete next[id];
      return next;
    });
  }
  async function reloadQueue(ids: string[]) {
    useAppStore.getState().refresh(true);
    try {
      await list.reloadAll();
    } finally {
      forget(ids);
    }
  }

  async function handleSingleApprove(requestId: string, expiryMinutes: number) {
    setProcessing(requestId);
    markDecided([requestId], { status: "APPROVED" });

    try {
      const res = await handleApproval(requestId, "APPROVE", undefined, expiryMinutes);
      if (res?.error) {
        forget([requestId]);
        setNotice({ tone: "error", text: res.error });
      }
      void reloadQueue([requestId]);
    } catch {
      forget([requestId]);
      setNotice({ tone: "error", text: "Could not approve. Check the connection and try again." });
    } finally {
      setProcessing(null);
    }
  }

  async function handleSingleReject(requestId: string, rejectReason: string) {
    if (!rejectReason.trim()) return;
    setProcessing(requestId);
    markDecided([requestId], { status: "REJECTED", rejectionReason: rejectReason });

    try {
      const res = await handleApproval(requestId, "REJECT", rejectReason);
      if (res?.error) {
        forget([requestId]);
        setNotice({ tone: "error", text: res.error });
      }
      void reloadQueue([requestId]);
    } catch {
      forget([requestId]);
      setNotice({ tone: "error", text: "Could not reject. Check the connection and try again." });
    } finally {
      setProcessing(null);
    }
  }

  async function handleBatchApprove() {
    if (selected.size === 0) return;
    setBatchProcessing(true);

    const selectedIds = Array.from(selected);
    markDecided(selectedIds, { status: "APPROVED" });

    try {
      const res: any = await batchApproval(selectedIds, "APPROVE");
      if (!res?.success) {
        // Back to the saved state; the reload shows the ones that did go through
        forget(selectedIds);
        setNotice({ tone: "error", text: res?.error || "Some requests could not be approved." });
      }
      void reloadQueue(selectedIds);
    } catch {
      forget(selectedIds);
      setNotice({ tone: "error", text: "Could not save. Check the connection and try again." });
    } finally {
      setBatchProcessing(false);
      setSelected(new Set());
    }
  }

  return (
    <div className="relative mx-auto w-full max-w-7xl space-y-5 pb-28">
      <TopLoadingBar active={!!processing || batchProcessing} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-light tracking-tight text-zinc-100 sm:text-3xl">Requests</h1>
        {counts.PENDING > 0 && (
          <span className="inline-flex items-center rounded-full bg-gradient-to-b from-[#ff6a55] to-[#d23420] px-4 py-1.5 text-sm font-semibold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_10px_20px_-12px_rgba(224,68,42,0.7)]">
            {counts.PENDING} to decide
          </span>
        )}
      </div>

      {notice && (
        <Banner tone={notice.tone === "error" ? "error" : "info"} onClose={() => setNotice(null)}>
          {notice.text}
        </Banner>
      )}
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

      <SlideTabs
        label="Status"
        value={activeTab}
        onChange={(v) => {
          setActiveTab(v);
          setCurrentPage(1);
          setSelected(new Set());
        }}
        options={[
          { id: "PENDING", label: "Pending", count: counts.PENDING },
          { id: "ACCEPTED", label: "Accepted", count: counts.ACCEPTED },
          { id: "REJECTED", label: "Rejected", count: counts.REJECTED },
          { id: "ALL", label: "All", count: counts.ALL },
        ]}
        className="w-full sm:w-[520px]"
      />

      {pendingItems.length > 0 && (
        <button
          type="button"
          onClick={selectAll}
          className="inline-flex h-10 items-center gap-2 rounded-full border border-zinc-800 bg-white px-4 text-sm font-semibold text-zinc-300 transition-colors hover:border-orange-500/40 hover:text-zinc-100"
        >
          <span className={`flex h-5 w-5 items-center justify-center rounded-md border-2 ${selected.size > 0 ? "border-[#d23420] bg-[#d23420] text-white" : "border-zinc-600"}`}>
            {selected.size > 0 && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
          </span>
          {selected.size > 0 ? `${selected.size} selected · clear` : "Select up to 5"}
        </button>
      )}

      <div className={list.busy ? "opacity-70 transition-opacity" : "transition-opacity"}>
        {filteredRequests.length === 0 ? (
          <div className="glass-card flex flex-col items-center gap-3 rounded-3xl px-5 py-12 text-center">
            <span className="icon-tile flex h-14 w-14 items-center justify-center rounded-2xl">
              <ClipboardCheck className="h-7 w-7" aria-hidden="true" />
            </span>
            <p className="text-base font-semibold text-zinc-100">{activeTab === "PENDING" ? "Nothing waiting for you" : "No requests here"}</p>
          </div>
        ) : (
          <ul className="space-y-2.5">
            {filteredRequests.map((req: any) => (
              <RequestRow
                key={req.id}
                req={req}
                onOpen={setOpenReq}
                select={req.status === "PENDING" ? { checked: selected.has(req.id), toggle: () => toggleSelect(req.id) } : undefined}
              />
            ))}
          </ul>
        )}
      </div>

      <PagerBar page={shownPage} pageSize={PAGE_SIZE} total={total} onPageChange={setCurrentPage} itemLabel="requests" />

      {/* The request in full, with the decision at the bottom */}
      <RequestPopup
        req={openReq}
        onClose={() => setOpenReq(null)}
        decide={
          openReq && openReq.status === "PENDING"
            ? {
                busy: processing === openReq.id,
                approve: (mins) => {
                  const id = openReq.id;
                  setOpenReq(null);
                  void handleSingleApprove(id, mins);
                },
                reject: (reason) => {
                  const id = openReq.id;
                  setOpenReq(null);
                  void handleSingleReject(id, reason);
                },
              }
            : undefined
        }
      />

      {/* Selected requests: approve together */}
      {selected.size > 0 && (
        <div className="fixed bottom-[5.25rem] left-1/2 z-50 flex max-w-[calc(100vw-1.5rem)] -translate-x-1/2 items-center gap-2 rounded-full border border-orange-500/20 bg-white py-1.5 pl-4 pr-1.5 shadow-[0_16px_36px_-14px_rgba(16,24,40,0.4)] sm:bottom-24">
          <span className="whitespace-nowrap pr-1 text-sm font-semibold text-zinc-100">{selected.size} selected</span>
          <button
            type="button"
            disabled={batchProcessing}
            onClick={() => void handleBatchApprove()}
            className="inline-flex h-10 items-center gap-1.5 rounded-full bg-gradient-to-b from-[#ff6a55] to-[#d23420] px-4 text-sm font-semibold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.35)] hover:brightness-105 disabled:opacity-60"
          >
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> Approve
          </button>
        </div>
      )}
    </div>
  );
}
