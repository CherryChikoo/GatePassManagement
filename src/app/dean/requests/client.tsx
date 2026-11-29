"use client";
import { ThemedSelect } from "@/components/ui/themed-select";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea, Modal } from "@/components/ui/primitives";
import { handleApproval, batchApproval } from "@/server/actions/approvals";
import { CheckCircle2, XCircle, ClipboardCheck, CheckSquare } from "lucide-react";
import { Banner } from "@/components/ui/banner";
import { SearchBox } from "@/components/ui/search-box";
import { SlideTabs } from "@/components/ui/slide-tabs";
import { TopLoadingBar } from "@/components/ui/top-loading-bar";
import { RequestPopup, RequestRow } from "@/components/requests/request-row";
import { useAppStore } from "@/stores/app-store";
import { DashboardSkeleton } from "@/components/ui/dashboard-skeleton";
import { useStoreReady } from "@/components/providers/store-hydrator";
import { PagerBar } from "@/components/ui/pager-bar";

export function DeanRequestsClient() {
  const isReady = useStoreReady();
  const requests = useAppStore((s) => s.data.requests);
  const updateData = useAppStore((s) => s.updateData);
  // Result of an approve / reject that needs attention (shown above the list)
  const [notice, setNotice] = useState<{ tone: "error" | "info"; text: string } | null>(null);

  const [activeTab, setActiveTab] = useState<"PENDING" | "ACCEPTED" | "REJECTED">("PENDING");
  const [selectedDept, setSelectedDept] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [processing, setProcessing] = useState<Set<string>>(new Set());
  const [batchProcessing, setBatchProcessing] = useState(false);

  const [rejectModal, setRejectModal] = useState<{ id: string; name: string } | null>(null);
  const [approveModal, setApproveModal] = useState<{ id: string; name: string } | null>(null);
  const [batchRejectModal, setBatchRejectModal] = useState(false);
  const [rejectReason, setRejectReason] = useState("");
  const [expiryMinutes, setExpiryMinutes] = useState<number>(15);
  const [currentPage, setCurrentPage] = useState(1);
  // The request opened in the pop-up
  const [openReq, setOpenReq] = useState<any | null>(null);
  const PAGE_SIZE = 15;

  // Local optimistic overrides for instantaneous 0ms feedback
  const [localOverrides, setLocalOverrides] = useState<
    Record<string, { status: string; approvedAt?: string; rejectedAt?: string; rejectionReason?: string }>
  >({});

  if (!isReady || !requests) {
    return <DashboardSkeleton />;
  }

  // Merge server requests with optimistic overrides
  const rawRequests = (requests || []).map((item: any) => {
    if (localOverrides[item.id]) {
      return { ...item, ...localOverrides[item.id] };
    }
    return item;
  });

  // Extract unique departments for dropdown filter
  const departments = Array.from(
    new Set(
      rawRequests
        .map((r: any) => r.faculty?.department)
        .filter(Boolean)
    )
  ).sort() as string[];

  const filteredRequests = rawRequests
    .filter((item: any) => {
      // Department filter
      if (selectedDept !== "ALL" && item.faculty?.department !== selectedDept) return false;

      // Status filter
      if (activeTab === "PENDING" && item.status !== "PENDING") return false;
      if (
        activeTab === "ACCEPTED" &&
        item.status !== "APPROVED" &&
        item.status !== "COMPLETED" &&
        item.status !== "EXITED"
      )
        return false;
      if (
        activeTab === "REJECTED" &&
        item.status !== "REJECTED" &&
        item.status !== "CANCELLED" &&
        item.status !== "EXPIRED"
      )
        return false;

      // Search filter
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const facultyName = item.faculty?.profile?.name?.toLowerCase() || "";
        const empId = item.faculty?.employeeId?.toLowerCase() || "";
        const dept = item.faculty?.department?.toLowerCase() || "";
        const purpose = item.purpose?.toLowerCase() || "";
        const destination = item.destination?.toLowerCase() || "";

        return (
          facultyName.includes(q) ||
          empId.includes(q) ||
          dept.includes(q) ||
          purpose.includes(q) ||
          destination.includes(q)
        );
      }

      return true;
    })
    .sort((a: any, b: any) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  // Pagination
  const paginatedRequests = filteredRequests.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  // Tab counts
  const pendingCount = rawRequests.filter((r: any) => r.status === "PENDING").length;
  const acceptedCount = rawRequests.filter(
    (r: any) => r.status === "APPROVED" || r.status === "COMPLETED" || r.status === "EXITED"
  ).length;
  const rejectedCount = rawRequests.filter(
    (r: any) => r.status === "REJECTED" || r.status === "CANCELLED" || r.status === "EXPIRED"
  ).length;

  // Actions
  const handleSingleApprove = async (id: string, mins: number) => {
    setProcessing((prev) => new Set(prev).add(id));
    setApproveModal(null);

    // Instant optimistic update
    setLocalOverrides((prev) => ({
      ...prev,
      [id]: { status: "APPROVED", approvedAt: new Date().toISOString() },
    }));

    try {
      const res: any = await handleApproval(id, "APPROVE", undefined, mins);
      if (res?.error) {
        // Rollback and tell the user why
        setLocalOverrides((prev) => {
          const next = { ...prev };
          delete next[id];
          return next;
        });
        setNotice({ tone: "error", text: res.error });
        useAppStore.getState().refresh(true);
      } else if (res?.action === "PARTIAL") {
        // "Both HOD & Dean" pass: still pending until the HOD approves
        setLocalOverrides((prev) => {
          const next = { ...prev };
          delete next[id];
          return next;
        });
        updateData("requests", (prev: any[]) =>
          (prev || []).map((p: any) => (p.id === id ? { ...p, deanApprovedAt: new Date().toISOString() } : p))
        );
        setNotice({ tone: "info", text: res.message || "Approved. Waiting for the HOD's approval." });
        useAppStore.getState().refresh(true);
      } else {
        updateData("requests", (prev: any[]) =>
          (prev || []).map((p: any) => (p.id === id ? { ...p, status: "APPROVED", approvedAt: new Date().toISOString() } : p))
        );
      }
    } catch {
      setLocalOverrides((prev) => {
        const next = { ...prev };
        delete next[id];
        return next;
      });
      setNotice({ tone: "error", text: "Could not approve. Check the connection and try again." });
    } finally {
      setProcessing((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
    }
  };

  const handleSingleReject = async (id: string, reason: string) => {
    if (!reason.trim()) return;
    setProcessing((prev) => new Set(prev).add(id));
    setRejectModal(null);
    setRejectReason("");

    // Instant optimistic update
    setLocalOverrides((prev) => ({
      ...prev,
      [id]: { status: "REJECTED", rejectedAt: new Date().toISOString(), rejectionReason: reason },
    }));

    try {
      const res = await handleApproval(id, "REJECT", reason);
      if (res?.error) {
        setLocalOverrides((prev) => {
          const next = { ...prev };
          delete next[id];
          return next;
        });
        setNotice({ tone: "error", text: res.error });
        useAppStore.getState().refresh(true);
      } else {
        updateData("requests", (prev: any[]) =>
          (prev || []).map((p: any) =>
            p.id === id ? { ...p, status: "REJECTED", rejectedAt: new Date().toISOString(), rejectionReason: reason } : p
          )
        );
      }
    } catch {
      setLocalOverrides((prev) => {
        const next = { ...prev };
        delete next[id];
        return next;
      });
      setNotice({ tone: "error", text: "Could not reject. Check the connection and try again." });
    } finally {
      setProcessing((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
    }
  };

  // Batch actions
  const handleBatchApprove = async () => {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;
    setBatchProcessing(true);

    const now = new Date().toISOString();
    setLocalOverrides((prev) => {
      const next = { ...prev };
      ids.forEach((id) => {
        next[id] = { status: "APPROVED", approvedAt: now };
      });
      return next;
    });

    try {
      const res: any = await batchApproval(ids, "APPROVE");
      const failedIds: string[] = res?.success
        ? []
        : (res?.results?.filter((r: any) => !r.success).map((r: any) => r.id) ?? ids);
      // "Both HOD & Dean" passes stay pending until the HOD also approves
      const partialIds: string[] = (res?.results || [])
        .filter((r: any) => r.success && r.action === "PARTIAL")
        .map((r: any) => r.id);
      const okIds = ids.filter((id) => !failedIds.includes(id) && !partialIds.includes(id));
      if (okIds.length > 0) {
        updateData("requests", (prev: any[]) =>
          (prev || []).map((p: any) => (okIds.includes(p.id) ? { ...p, status: "APPROVED", approvedAt: now } : p))
        );
      }
      if (partialIds.length > 0) {
        setLocalOverrides((prev) => {
          const next = { ...prev };
          partialIds.forEach((id) => delete next[id]);
          return next;
        });
        updateData("requests", (prev: any[]) =>
          (prev || []).map((p: any) => (partialIds.includes(p.id) ? { ...p, deanApprovedAt: now } : p))
        );
        useAppStore.getState().refresh(true);
      }
      if (failedIds.length > 0) {
        // Roll back only the ones that failed
        setLocalOverrides((prev) => {
          const next = { ...prev };
          failedIds.forEach((id) => delete next[id]);
          return next;
        });
        setNotice({ tone: "error", text: res?.error || "Some requests could not be approved." });
        useAppStore.getState().refresh(true);
      }
      setSelectedIds(new Set(failedIds));
    } catch {
      setLocalOverrides((prev) => {
        const next = { ...prev };
        ids.forEach((id) => delete next[id]);
        return next;
      });
      setNotice({ tone: "error", text: "Could not save. Check the connection and try again." });
    } finally {
      setBatchProcessing(false);
    }
  };

  const handleBatchReject = async () => {
    const ids = Array.from(selectedIds);
    if (ids.length === 0 || !rejectReason.trim()) return;
    setBatchProcessing(true);
    setBatchRejectModal(false);

    const now = new Date().toISOString();
    setLocalOverrides((prev) => {
      const next = { ...prev };
      ids.forEach((id) => {
        next[id] = { status: "REJECTED", rejectedAt: now, rejectionReason: rejectReason };
      });
      return next;
    });

    try {
      const res: any = await batchApproval(ids, "REJECT", rejectReason);
      const failedIds: string[] = res?.success
        ? []
        : (res?.results?.filter((r: any) => !r.success).map((r: any) => r.id) ?? ids);
      const okIds = ids.filter((id) => !failedIds.includes(id));
      if (okIds.length > 0) {
        updateData("requests", (prev: any[]) =>
          (prev || []).map((p: any) =>
            okIds.includes(p.id) ? { ...p, status: "REJECTED", rejectedAt: now, rejectionReason: rejectReason } : p
          )
        );
      }
      if (failedIds.length > 0) {
        setLocalOverrides((prev) => {
          const next = { ...prev };
          failedIds.forEach((id) => delete next[id]);
          return next;
        });
        setNotice({ tone: "error", text: res?.error || "Some requests could not be rejected." });
        useAppStore.getState().refresh(true);
      } else {
        setRejectReason("");
      }
      setSelectedIds(new Set(failedIds));
    } catch {
      setLocalOverrides((prev) => {
        const next = { ...prev };
        ids.forEach((id) => delete next[id]);
        return next;
      });
      setNotice({ tone: "error", text: "Could not save. Check the connection and try again." });
    } finally {
      setBatchProcessing(false);
    }
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else {
        if (next.size >= 5) return prev;
        next.add(id);
      }
      return next;
    });
  };

  const tabs = [
    { id: "PENDING" as const, label: "Pending", count: pendingCount },
    { id: "ACCEPTED" as const, label: "Approved", count: acceptedCount },
    { id: "REJECTED" as const, label: "Rejected", count: rejectedCount },
  ];

  return (
    <div className="relative mx-auto w-full max-w-7xl space-y-5 pb-28">
      <TopLoadingBar active={processing.size > 0 || batchProcessing} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-light tracking-tight text-zinc-100 sm:text-3xl">Faculty passes</h1>
        {pendingCount > 0 && (
          <span className="inline-flex items-center rounded-full bg-gradient-to-b from-[#ff6a55] to-[#d23420] px-4 py-1.5 text-sm font-semibold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_10px_20px_-12px_rgba(224,68,42,0.7)]">
            {pendingCount} to decide
          </span>
        )}
      </div>

      {notice && (
        <Banner tone={notice.tone === "error" ? "error" : "info"} onClose={() => setNotice(null)}>
          {notice.text}
        </Banner>
      )}

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <SlideTabs
          label="Status"
          value={activeTab}
          onChange={(v) => {
            setActiveTab(v);
            setCurrentPage(1);
            setSelectedIds(new Set());
          }}
          options={tabs}
          className="w-full sm:w-[400px]"
        />
        <ThemedSelect
          value={selectedDept}
          onChange={(e) => {
            setSelectedDept(e.target.value);
            setCurrentPage(1);
          }}
          aria-label="Department"
          className="h-11 w-full rounded-full! bg-white! font-semibold sm:w-56"
        >
          <option value="ALL">All departments</option>
          {departments.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </ThemedSelect>
        <div className="min-w-0 flex-1">
          <SearchBox
            value={searchQuery}
            onChange={(v) => {
              setSearchQuery(v);
              setCurrentPage(1);
            }}
            placeholder="Search name, employee ID…"
          />
        </div>
      </div>

      {activeTab === "PENDING" && paginatedRequests.length > 0 && (
        <button
          type="button"
          onClick={() =>
            setSelectedIds((prev) => (prev.size > 0 ? new Set() : new Set(paginatedRequests.filter((r: any) => r.status === "PENDING").slice(0, 5).map((r: any) => r.id))))
          }
          className="inline-flex h-10 items-center gap-2 rounded-full border border-zinc-800 bg-white px-4 text-sm font-semibold text-zinc-300 transition-colors hover:border-orange-500/40 hover:text-zinc-100"
        >
          <span className={`flex h-5 w-5 items-center justify-center rounded-md border-2 ${selectedIds.size > 0 ? "border-[#d23420] bg-[#d23420] text-white" : "border-zinc-600"}`}>
            {selectedIds.size > 0 && <CheckSquare className="h-3.5 w-3.5" aria-hidden="true" />}
          </span>
          {selectedIds.size > 0 ? `${selectedIds.size} selected · clear` : "Select up to 5"}
        </button>
      )}

      {paginatedRequests.length === 0 ? (
        <div className="glass-card flex flex-col items-center gap-3 rounded-3xl px-5 py-12 text-center">
          <span className="icon-tile flex h-14 w-14 items-center justify-center rounded-2xl">
            <ClipboardCheck className="h-7 w-7" aria-hidden="true" />
          </span>
          <p className="text-base font-semibold text-zinc-100">{activeTab === "PENDING" ? "Nothing waiting for you" : "No requests here"}</p>
        </div>
      ) : (
        <ul className="space-y-2.5">
          {paginatedRequests.map((req: any) => (
            <RequestRow
              key={req.id}
              req={req}
              onOpen={setOpenReq}
              select={activeTab === "PENDING" && req.status === "PENDING" ? { checked: selectedIds.has(req.id), toggle: () => toggleSelect(req.id) } : undefined}
            />
          ))}
        </ul>
      )}

      <PagerBar page={currentPage} pageSize={PAGE_SIZE} total={filteredRequests.length} onPageChange={setCurrentPage} itemLabel="requests" />

      <RequestPopup
        req={openReq}
        onClose={() => setOpenReq(null)}
        decide={
          openReq && openReq.status === "PENDING"
            ? {
                busy: processing.has(openReq.id),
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

      <Modal open={batchRejectModal} onClose={() => setBatchRejectModal(false)} title={`Reject ${selectedIds.size} requests`}>
        <div className="space-y-4">
          <p className="text-sm font-semibold text-zinc-300">Reason for rejecting</p>
          <Textarea value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} rows={3} />
          <div className="grid grid-cols-2 gap-2.5">
            <Button variant="outline" onClick={() => setBatchRejectModal(false)}>
              Cancel
            </Button>
            <Button variant="destructive" disabled={!rejectReason.trim()} onClick={() => void handleBatchReject()}>
              Reject all
            </Button>
          </div>
        </div>
      </Modal>

      {selectedIds.size > 0 && activeTab === "PENDING" && (
        <div className="fixed bottom-[5.25rem] left-1/2 z-50 flex max-w-[calc(100vw-1.5rem)] -translate-x-1/2 items-center gap-2 rounded-full border border-orange-500/20 bg-white py-1.5 pl-4 pr-1.5 shadow-[0_16px_36px_-14px_rgba(16,24,40,0.4)] sm:bottom-24">
          <span className="whitespace-nowrap pr-1 text-sm font-semibold text-zinc-100">{selectedIds.size} selected</span>
          <button
            type="button"
            disabled={batchProcessing}
            onClick={() => setBatchRejectModal(true)}
            className="inline-flex h-10 items-center gap-1.5 rounded-full border border-red-500/30 bg-white px-4 text-sm font-semibold text-red-600 hover:bg-red-500/[0.06] disabled:opacity-60"
          >
            <XCircle className="h-4 w-4" aria-hidden="true" /> Reject
          </button>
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
