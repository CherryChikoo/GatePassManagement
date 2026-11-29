"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea, Modal } from "@/components/ui/primitives";
import { Banner } from "@/components/ui/banner";
import { SearchBox } from "@/components/ui/search-box";
import { SlideTabs } from "@/components/ui/slide-tabs";
import { RequestPopup, RequestRow } from "@/components/requests/request-row";
import { PagerBar } from "@/components/ui/pager-bar";
import { handleApproval, batchApproval } from "@/server/actions/approvals";
import { CheckCircle2, XCircle, ClipboardCheck, CheckSquare, UserCheck } from "lucide-react";
import { MentorRequestsList } from "@/components/requests/mentor-request-card";
import { useAppStore } from "@/stores/app-store";
import { DashboardSkeleton } from "@/components/ui/dashboard-skeleton";
import { useStoreReady } from "@/components/providers/store-hydrator";
import { TopLoadingBar } from "@/components/ui/top-loading-bar";

/** The request lists as they are now, to put back if an optimistic approve / reject fails */
function snapshotRequests() {
  const d = useAppStore.getState().data;
  return { allRequests: d.allRequests, requests: d.requests };
}
function restoreRequests(snap: { allRequests: any; requests: any }) {
  const st = useAppStore.getState();
  if (snap.allRequests !== undefined) st.setData("allRequests", snap.allRequests);
  if (snap.requests !== undefined) st.setData("requests", snap.requests);
}

/** A student pass still with the mentor: the HOD cannot decide yet */
const isWaitingMentor = (r: any) => !r.facultyId && r.status === "PENDING" && r.mentorStatus === "WAITING" && !r.mentorUnavailable;

export function FacultyAdminRequestsClient() {
  const isReady = useStoreReady();
  const allRequests = useAppStore((s) => s.data.allRequests || s.data.requests);
  const updateData = useAppStore((s) => s.updateData);

  const [activeTab, setActiveTab] = useState<"PENDING" | "ACCEPTED" | "REJECTED">("PENDING");
  const [targetType, setTargetType] = useState<"ALL" | "FACULTY" | "STUDENTS">("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [processing, setProcessing] = useState<Set<string>>(new Set());
  // Result of an approve / reject that needs the HOD's attention (shown above the list)
  const [notice, setNotice] = useState<{ tone: "error" | "info"; text: string } | null>(null);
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

  // Local optimistic overrides for 0ms instantaneous UI feedback
  const [localOverrides, setLocalOverrides] = useState<
    Record<string, { status: string; approvedAt?: string; rejectedAt?: string; rejectionReason?: string }>
  >({});

  if (!isReady || !allRequests) {
    return <DashboardSkeleton />;
  }

  // Merge server requests with instant local optimistic overrides
  const rawRequests = (allRequests || []).map((item: any) => {
    if (localOverrides[item.id]) {
      return { ...item, ...localOverrides[item.id] };
    }
    return item;
  });

  const filteredRequests = rawRequests
    .filter((item: any) => {
      const isFacultyPass = !!item.facultyId;

      // Target filter
      if (targetType === "FACULTY" && !isFacultyPass) return false;
      if (targetType === "STUDENTS" && isFacultyPass) return false;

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
        const studentName = item.student?.profile?.name?.toLowerCase() || "";
        const facultyName = item.faculty?.profile?.name?.toLowerCase() || "";
        const roll = item.student?.studentRoll?.toLowerCase() || "";
        const empId = item.faculty?.employeeId?.toLowerCase() || "";
        const purpose = item.purpose?.toLowerCase() || "";
        const destination = item.destination?.toLowerCase() || "";

        if (
          !studentName.includes(q) &&
          !facultyName.includes(q) &&
          !roll.includes(q) &&
          !empId.includes(q) &&
          !purpose.includes(q) &&
          !destination.includes(q)
        ) {
          return false;
        }
      }

      return true;
    })
    .sort((a: any, b: any) => {
      if (activeTab === "ACCEPTED") {
        // Show recently accepted items at the very top
        const timeA = new Date(a.approvedAt || a.updatedAt || a.createdAt).getTime();
        const timeB = new Date(b.approvedAt || b.updatedAt || b.createdAt).getTime();
        return timeB - timeA;
      }
      if (activeTab === "REJECTED") {
        // Show recently rejected items at the very top
        const timeA = new Date(a.rejectedAt || a.updatedAt || a.createdAt).getTime();
        const timeB = new Date(b.rejectedAt || b.updatedAt || b.createdAt).getTime();
        return timeB - timeA;
      }
      // PENDING: newest requests first
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });

  const paginatedRequests = filteredRequests.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE
  );

  // Passes with the mentor are listed (greyed) but are not the HOD's to decide yet
  const pendingCount = rawRequests.filter((r: any) => r.status === "PENDING" && !isWaitingMentor(r)).length;
  const acceptedCount = rawRequests.filter(
    (r: any) => r.status === "APPROVED" || r.status === "COMPLETED" || r.status === "EXITED"
  ).length;
  const rejectedCount = rawRequests.filter(
    (r: any) => r.status === "REJECTED" || r.status === "CANCELLED" || r.status === "EXPIRED"
  ).length;

  const facultyPendingCount = rawRequests.filter(
    (r: any) => !!r.facultyId && r.status === "PENDING" && !isWaitingMentor(r)
  ).length;
  const studentPendingCount = rawRequests.filter(
    (r: any) => !r.facultyId && r.status === "PENDING" && !isWaitingMentor(r)
  ).length;

  async function onAction(
    id: string,
    action: "APPROVE" | "REJECT",
    reason?: string,
    expiryMins?: number
  ) {
    const nowIso = new Date().toISOString();

    // 1. Instant local override (0ms UI latency) — immediately removes from Pending and places at top of Accepted/Rejected
    setLocalOverrides((prev) => ({
      ...prev,
      [id]: {
        status: action === "APPROVE" ? "APPROVED" : "REJECTED",
        approvedAt: action === "APPROVE" ? nowIso : undefined,
        rejectedAt: action === "REJECT" ? nowIso : undefined,
        rejectionReason: action === "REJECT" ? (reason || "Request denied") : undefined,
      },
    }));

    // 2. Also update Zustand store (put back if the server refuses)
    const before = snapshotRequests();
    updateData("allRequests", (prev: any[]) => {
      if (!prev) return [];
      return prev.map((r) =>
        r.id === id ? {
          ...r,
          status: action === "APPROVE" ? "APPROVED" : "REJECTED",
          approvedAt: action === "APPROVE" ? nowIso : r.approvedAt,
          rejectedAt: action === "REJECT" ? nowIso : r.rejectedAt,
          rejectionReason: action === "REJECT" ? (reason || "Request denied") : r.rejectionReason,
        } : r
      );
    });
    updateData("requests", (prev: any[]) => {
      if (!prev) return [];
      return prev.map((r) =>
        r.id === id ? {
          ...r,
          status: action === "APPROVE" ? "APPROVED" : "REJECTED",
          approvedAt: action === "APPROVE" ? nowIso : r.approvedAt,
          rejectedAt: action === "REJECT" ? nowIso : r.rejectedAt,
          rejectionReason: action === "REJECT" ? (reason || "Request denied") : r.rejectionReason,
        } : r
      );
    });

    if (action === "REJECT") setRejectModal(null);
    if (action === "APPROVE") setApproveModal(null);
    setSelectedIds((prev) => {
      const next = new Set(prev);
      next.delete(id);
      return next;
    });

    try {
      setProcessing((prev) => new Set(prev).add(id));
      const result: any = await handleApproval(id, action, reason, expiryMins);
      if (result.error) {
        setLocalOverrides((prev) => {
          const next = { ...prev };
          delete next[id];
          return next;
        });
        restoreRequests(before);
        setNotice({ tone: "error", text: result.error });
        useAppStore.getState().refresh(true);
      } else if (result.action === "PARTIAL") {
        // "Both HOD & Dean" pass: still pending until the Dean approves
        setLocalOverrides((prev) => {
          const next = { ...prev };
          delete next[id];
          return next;
        });
        const mark = (prev: any[]) => (prev || []).map((r) => (r.id === id ? { ...r, status: "PENDING", hodApprovedAt: nowIso } : r));
        updateData("allRequests", mark);
        updateData("requests", mark);
        setNotice({ tone: "info", text: result.message || "Approved. Waiting for the Dean's approval." });
        useAppStore.getState().refresh(true);
      } else {
        useAppStore.getState().refresh(true);
      }
    } catch {
      setLocalOverrides((prev) => {
        const next = { ...prev };
        delete next[id];
        return next;
      });
      restoreRequests(before);
      setNotice({ tone: "error", text: "Could not save. Check the connection and try again." });
      useAppStore.getState().refresh(true);
    } finally {
      setProcessing((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
      setRejectReason("");
      setExpiryMinutes(60);
    }
  }

  async function onBatchAction(action: "APPROVE" | "REJECT", reason?: string) {
    if (selectedIds.size === 0) return;
    setBatchProcessing(true);
    if (action === "REJECT") setBatchRejectModal(false);

    // Passes still with the mentor are skipped (the server refuses them too)
    const ids = Array.from(selectedIds)
      .filter((id) => !isWaitingMentor(rawRequests.find((r: any) => r.id === id) || {}))
      .slice(0, 5);
    if (ids.length === 0) {
      setBatchProcessing(false);
      setSelectedIds(new Set());
      return;
    }
    const nowIso = new Date().toISOString();

    const newOverrides: Record<string, any> = {};
    ids.forEach((id) => {
      newOverrides[id] = {
        status: action === "APPROVE" ? "APPROVED" : "REJECTED",
        approvedAt: action === "APPROVE" ? nowIso : undefined,
        rejectedAt: action === "REJECT" ? nowIso : undefined,
        rejectionReason: action === "REJECT" ? (reason || "Request denied") : undefined,
      };
    });
    setLocalOverrides((prev) => ({ ...prev, ...newOverrides }));

    const updateFn = (prev: any[]) => {
      if (!prev) return [];
      return prev.map((r) =>
        ids.includes(r.id)
          ? {
              ...r,
              status: action === "APPROVE" ? "APPROVED" : "REJECTED",
              approvedAt: action === "APPROVE" ? nowIso : r.approvedAt,
              rejectedAt: action === "REJECT" ? nowIso : r.rejectedAt,
              rejectionReason: action === "REJECT" ? (reason || "Request denied") : r.rejectionReason,
            }
          : r
      );
    };

    const before = snapshotRequests();
    updateData("allRequests", updateFn);
    updateData("requests", updateFn);

    try {
      const result: any = await batchApproval(ids, action, reason);
      if (result?.error || !result?.success) {
        setLocalOverrides((prev) => {
          const next = { ...prev };
          ids.forEach((id) => delete next[id]);
          return next;
        });
        restoreRequests(before);
        setNotice({ tone: "error", text: result?.error || "Some requests could not be processed. Please try again." });
      } else {
        // "Both HOD & Dean" passes stay pending until the Dean also approves
        const partialIds: string[] = (result.results || [])
          .filter((r: any) => r.action === "PARTIAL")
          .map((r: any) => r.id);
        if (partialIds.length > 0) {
          setLocalOverrides((prev) => {
            const next = { ...prev };
            partialIds.forEach((id) => delete next[id]);
            return next;
          });
          const mark = (prev: any[]) =>
            (prev || []).map((r) => (partialIds.includes(r.id) ? { ...r, status: "PENDING", hodApprovedAt: nowIso } : r));
          updateData("allRequests", mark);
          updateData("requests", mark);
        }
      }
      useAppStore.getState().refresh(true);
    } catch {
      setLocalOverrides((prev) => {
        const next = { ...prev };
        ids.forEach((id) => delete next[id]);
        return next;
      });
      restoreRequests(before);
      setNotice({ tone: "error", text: "Could not save. Check the connection and try again." });
      useAppStore.getState().refresh(true);
    } finally {
      setBatchProcessing(false);
      setSelectedIds(new Set());
      setRejectReason("");
    }
  }

  function toggleSelect(id: string) {
    if (isWaitingMentor(rawRequests.find((r: any) => r.id === id) || {})) return;
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else {
        if (next.size >= 5) {
          setNotice({ tone: "info", text: "You can select up to 5 requests at a time." });
          return prev;
        }
        next.add(id);
      }
      return next;
    });
  }

  function toggleSelectAll() {
    if (selectedIds.size > 0) {
      setSelectedIds(new Set());
    } else {
      const pendingIds = paginatedRequests
        .filter((r: any) => r.status === "PENDING" && !isWaitingMentor(r))
        .slice(0, 5)
        .map((r: any) => r.id);
      setSelectedIds(new Set(pendingIds));
    }
  }

  const openDecidable = !!openReq && openReq.status === "PENDING" && !isWaitingMentor(openReq) && !(openReq.approvalMode === "BOTH" && openReq.hodApprovedAt);
  const openNote = !openReq || openReq.status !== "PENDING"
    ? null
    : isWaitingMentor(openReq)
    ? `With the mentor — ${openReq.mentor?.profile?.name || "mentor"}. You can decide after the mentor approves.`
    : openReq.approvalMode === "BOTH" && openReq.hodApprovedAt
    ? "You approved — waiting for the Dean"
    : null;

  return (
    <div className="relative mx-auto w-full max-w-7xl space-y-5 pb-28">
      <TopLoadingBar active={processing.size > 0 || batchProcessing} />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-light tracking-tight text-zinc-100 sm:text-3xl">Requests</h1>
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

      {/* HODs can be mentors too: their own mentees' requests (same actions as the mentor's page) */}
      <MentorRequestsList
        tab="PENDING"
        compact
        hideWhenEmpty
        heading={
          <h2 className="flex items-center gap-2.5 text-lg font-semibold text-zinc-100">
            <span className="icon-tile flex h-9 w-9 items-center justify-center rounded-xl">
              <UserCheck className="h-4 w-4" aria-hidden="true" />
            </span>
            Your mentees
          </h2>
        }
      />

      {/* Filters: what state · whose passes · search */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <SlideTabs
          label="Status"
          value={activeTab}
          onChange={(v) => {
            setActiveTab(v);
            setCurrentPage(1);
            setSelectedIds(new Set());
          }}
          options={[
            { id: "PENDING", label: "Pending", count: pendingCount },
            { id: "ACCEPTED", label: "Accepted", count: acceptedCount },
            { id: "REJECTED", label: "Rejected", count: rejectedCount },
          ]}
          className="w-full sm:w-[400px]"
        />
        <SlideTabs
          label="Whose passes"
          value={targetType}
          onChange={(v) => {
            setTargetType(v);
            setCurrentPage(1);
          }}
          options={[
            { id: "ALL", label: "All" },
            { id: "STUDENTS", label: "Students", count: studentPendingCount || undefined },
            { id: "FACULTY", label: "Faculty", count: facultyPendingCount || undefined },
          ]}
          className="w-full sm:w-[340px]"
        />
        <div className="min-w-0 flex-1">
          <SearchBox
            value={searchQuery}
            onChange={(v) => {
              setSearchQuery(v);
              setCurrentPage(1);
            }}
            placeholder="Search name, roll, employee ID…"
          />
        </div>
      </div>

      {/* Select pending requests to decide several at once (up to 5) */}
      {activeTab === "PENDING" && paginatedRequests.some((r: any) => !isWaitingMentor(r)) && (
        <button
          type="button"
          onClick={toggleSelectAll}
          className="inline-flex h-10 items-center gap-2 rounded-full border border-zinc-800 bg-white px-4 text-sm font-semibold text-zinc-300 transition-colors hover:border-orange-500/40 hover:text-zinc-100"
        >
          <span className={`flex h-5 w-5 items-center justify-center rounded-md border-2 ${selectedIds.size > 0 ? "border-[#d23420] bg-[#d23420] text-white" : "border-zinc-600"}`}>
            {selectedIds.size > 0 && <CheckSquare className="h-3.5 w-3.5" aria-hidden="true" />}
          </span>
          {selectedIds.size > 0 ? `${selectedIds.size} selected · clear` : "Select up to 5"}
        </button>
      )}

      {/* The list */}
      {paginatedRequests.length === 0 ? (
        <div className="glass-card flex flex-col items-center gap-3 rounded-3xl px-5 py-12 text-center">
          <span className="icon-tile flex h-14 w-14 items-center justify-center rounded-2xl">
            <ClipboardCheck className="h-7 w-7" aria-hidden="true" />
          </span>
          <p className="text-base font-semibold text-zinc-100">
            {activeTab === "PENDING" ? "Nothing waiting for you" : activeTab === "ACCEPTED" ? "No accepted requests" : "No rejected requests"}
          </p>
        </div>
      ) : (
        <ul className="space-y-2.5">
          {paginatedRequests.map((req: any) => {
            const waiting = isWaitingMentor(req);
            const decidable = activeTab === "PENDING" && !waiting && !(req.approvalMode === "BOTH" && req.hodApprovedAt);
            return (
              <RequestRow
                key={req.id}
                req={req}
                muted={waiting}
                onOpen={setOpenReq}
                select={decidable ? { checked: selectedIds.has(req.id), toggle: () => toggleSelect(req.id) } : undefined}
              />
            );
          })}
        </ul>
      )}

      <PagerBar page={currentPage} pageSize={PAGE_SIZE} total={filteredRequests.length} onPageChange={setCurrentPage} itemLabel="requests" />

      {/* The request in full, with the decision at the bottom */}
      <RequestPopup
        req={openReq}
        onClose={() => setOpenReq(null)}
        note={openNote}
        decide={
          openDecidable
            ? {
                busy: processing.has(openReq.id),
                approve: (mins) => {
                  const id = openReq.id;
                  setOpenReq(null);
                  void onAction(id, "APPROVE", undefined, mins);
                },
                reject: (reason) => {
                  const id = openReq.id;
                  setOpenReq(null);
                  void onAction(id, "REJECT", reason);
                },
              }
            : undefined
        }
      />

      {/* Several at once: reason for rejecting all of them */}
      <Modal open={batchRejectModal} onClose={() => setBatchRejectModal(false)} title={`Reject ${selectedIds.size} requests`}>
        <div className="space-y-4">
          <p className="text-sm font-semibold text-zinc-300">Reason for rejecting</p>
          <Textarea value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} rows={3} />
          <div className="grid grid-cols-2 gap-2.5">
            <Button variant="outline" onClick={() => setBatchRejectModal(false)}>
              Cancel
            </Button>
            <Button variant="destructive" disabled={!rejectReason.trim()} onClick={() => onBatchAction("REJECT", rejectReason)}>
              Reject all
            </Button>
          </div>
        </div>
      </Modal>

      {/* Selected requests: one floating bar to decide them together */}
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
            onClick={() => onBatchAction("APPROVE")}
            className="inline-flex h-10 items-center gap-1.5 rounded-full bg-gradient-to-b from-[#ff6a55] to-[#d23420] px-4 text-sm font-semibold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.35)] hover:brightness-105 disabled:opacity-60"
          >
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> Approve
          </button>
        </div>
      )}
    </div>
  );
}
