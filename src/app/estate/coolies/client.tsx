"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { SearchBox, ToolbarDate, useKeepPrevious, scrollListIntoView } from "@/components/ui/search-box";
import { useDebounced } from "@/hooks/use-paged-list";
import { RecordPopup } from "@/components/registers/register-pages";
import { Loader2, BadgeCheck, Check, CheckCircle2, ChevronRight, HardHat, LogOut, TriangleAlert, Users, Wallet, X } from "lucide-react";
import { useT } from "@/components/providers/language-provider";
import { Modal, StatCard } from "@/components/ui/primitives";
import { PagerBar } from "@/components/ui/pager-bar";
import { formatInstant, newClientToken } from "@/components/registers/format";
import { registerMessage } from "@/components/registers/localize";
import { actionErrorMessage } from "@/lib/deployment";
import { slugForKey } from "@/lib/registers/custom";
import { BILL_PAY_MODES, COOLIE_BOOKS, REGISTER_BY_KEY, type RegisterKey } from "@/lib/registers/definitions";
import type { CoolieDay, CoolieDayRow } from "@/server/actions/registers";
import { useGateData } from "@/lib/gate-cache";
import { callGate } from "@/lib/gate-call";
import { useLiveTopics } from "@/lib/realtime/live";
import { cn } from "@/lib/utils";

// A save in either coolie book (Security's entry or Out, or a payment) refreshes the day
const LIVE = COOLIE_BOOKS.map((k) => `reg:${k}`);
const PAGE_SIZE = 30;
const FIELD = "flex h-12 w-full rounded-2xl border-[1.5px] border-zinc-600 bg-zinc-950 px-4 text-base text-zinc-100 outline-none focus:border-orange-500 focus:bg-zinc-900";
const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });

type Dialog = { kind: "out" | "pay"; rows: CoolieDayRow[] };
type Notice = { tone: "ok" | "warn"; text: string };
const rowKey = (r: CoolieDayRow) => `${r.entryId}:${r.index}`;

type Book = "ALL" | (typeof COOLIE_BOOKS)[number];
type State = "ALL" | "UNPAID" | "PAID";

export function CooliePaymentsView({ canPay, role }: { canPay: boolean; role?: string }) {
  // A tapped row opens its record right here (pop-up), not the whole book
  const [openRecord, setOpenRecord] = useState<{ key: string; id: string; date: string } | null>(null);
  const t = useT();
  const [date, setDate] = useState(today);
  const [book, setBook] = useState<Book>("ALL");
  const [state, setState] = useState<State>("ALL");
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const q = useDebounced(search, 300).slice(0, 100).toLowerCase();
  const { data, error, reload } = useGateData<CoolieDay>(`estate-coolies|${date}`, () => callGate("getCoolieDay", [date], 15_000) as Promise<CoolieDay>, LIVE);
  // Keeps the live connection open on this screen (the day refreshes by itself)
  useLiveTopics(LIVE, () => {});
  const kept = useKeepPrevious(data);
  const ok = kept.shown && "success" in kept.shown ? kept.shown : null;
  const listRef = useRef<HTMLDivElement>(null);
  const canOut = canPay || role === "ESTATE_MANAGER" || role === "ADMIN";
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [remark, setRemark] = useState("");
  const [amount, setAmount] = useState("");
  const [mode, setMode] = useState<string>(BILL_PAY_MODES[0]);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  useEffect(() => {
    if (notice?.tone !== "ok") return;
    const id = setTimeout(() => setNotice(null), 5000);
    return () => clearTimeout(id);
  }, [notice]);
  const toggle = (r: CoolieDayRow) =>
    setPicked((cur) => {
      const next = new Set(cur);
      const k = rowKey(r);
      if (next.has(k)) next.delete(k);
      else next.add(k);
      return next;
    });
  const openDialog = (kind: "out" | "pay", rows: CoolieDayRow[]) => {
    if (rows.length === 0) return;
    setRemark("");
    setAmount("");
    setMode(BILL_PAY_MODES[0]);
    setFormError(null);
    setDialog({ kind, rows });
  };
  const goPage = (p: number) => {
    setPage(p);
    scrollListIntoView(listRef.current);
  };

  const found = ok && q
    ? ok.rows.filter((r) => [r.no, r.name, r.contractor, REGISTER_BY_KEY[r.book as RegisterKey]?.title].some((v) => v && v.toLowerCase().includes(q)))
    : ok?.rows ?? [];
  const inBook = found.filter((r) => book === "ALL" || r.book === book);
  const paidCount = inBook.filter((r) => r.paid).length;
  const shown = inBook.filter((r) => state === "ALL" || (state === "PAID") === !!r.paid);
  const pickedRows = useMemo(() => (ok ? ok.rows.filter((r) => picked.has(rowKey(r))) : []), [ok, picked]);
  const outable = pickedRows.filter((r) => !r.outTime);
  const payable = pickedRows.filter((r) => !r.paid);
  const allShownPicked = shown.length > 0 && shown.every((r) => picked.has(rowKey(r)));
  const pageRows = shown.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  async function save() {
    if (!dialog || busy) return;
    const { kind, rows } = dialog;
    if (kind === "out" && !remark.trim()) return setFormError("Remark: enter why they go out now");
    setBusy(true);
    setFormError(null);
    const groups = new Map<string, CoolieDayRow[]>();
    for (const r of rows) groups.set(r.entryId, [...(groups.get(r.entryId) ?? []), r]);
    const entries = [...groups.entries()];
    const results = await Promise.all(
      entries.map(async ([entryId, rs]): Promise<string | null> => {
        const indexes = rs.map((r) => r.index);
        try {
          const res: any =
            kind === "out"
              ? await callGate("markCoolieOut", [entryId, indexes, remark.trim(), newClientToken()])
              : await callGate("markCooliesPaid", [entryId, indexes, { amount, mode, remark: remark.trim() }]);
          return res?.error ? registerMessage(t, res.error) : null;
        } catch (err) {
          return actionErrorMessage(err, t("Could not save. Please try again."));
        }
      })
    );
    setBusy(false);
    const done = new Set<string>();
    let saved = 0;
    let reason = "";
    results.forEach((err, i) => {
      if (err) reason = reason || err;
      else {
        saved += entries[i][1].length;
        entries[i][1].forEach((r) => done.add(rowKey(r)));
      }
    });
    void reload();
    if (saved === 0) return setFormError(reason);
    setPicked((cur) => new Set([...cur].filter((k) => !done.has(k))));
    setDialog(null);
    const failed = rows.length - saved;
    setNotice(
      failed === 0
        ? { tone: "ok", text: t("Saved for {n} coolies", { n: saved }) }
        : { tone: "warn", text: t("{ok} of {n} saved; {bad} failed: {reason}", { ok: saved, n: rows.length, bad: failed, reason }) }
    );
  }

  const bookTabs: { key: Book; title: string }[] = [
    { key: "ALL", title: t("All books") },
    ...COOLIE_BOOKS.map((k) => ({ key: k as Book, title: t(REGISTER_BY_KEY[k as RegisterKey].title) })),
  ];
  const stateCards: { key: State; title: string; value: number | string; icon: React.ReactNode; tone: "info" | "waiting" | "done" }[] = [
    { key: "ALL", title: t("Coolies"), value: ok ? inBook.length : 0, icon: <Users />, tone: "info" },
    { key: "UNPAID", title: t("Not paid"), value: ok ? inBook.length - paidCount : 0, icon: <Wallet />, tone: "waiting" },
    { key: "PAID", title: t("Paid"), value: ok ? paidCount : 0, icon: <BadgeCheck />, tone: "done" },
  ];

  return (
    <div className="mx-auto w-full max-w-7xl space-y-5 sm:space-y-6">
      {openRecord && (
        <RecordPopup registerKey={openRecord.key} id={openRecord.id} date={openRecord.date} estateRole={role} onClose={() => setOpenRecord(null)} />
      )}
      {/* Title, then one bar: the books as a segmented switch and the day picker on the right */}
      <h1 className="text-2xl font-light tracking-tight text-zinc-100 sm:text-3xl">{t("Coolie payments")}</h1>
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <SearchBox value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder={t("Search coolies…")} />
        <ToolbarDate value={date} max={today()} onChange={(v) => { setDate(v); setPage(1); setPicked(new Set()); }} />
      </div>
      <div className="flex">
      <div role="tablist" className="flex w-full gap-1 overflow-x-auto rounded-full border border-orange-500/15 bg-white p-1.5 shadow-[inset_0_1px_2px_rgba(16,24,40,0.06)] scrollbar-none lg:w-auto">
        {bookTabs.map((b) => {
          const on = b.key === book;
          return (
            <button
              key={b.key}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => {
                setBook(b.key);
                setPage(1);
              }}
              className={cn(
                "h-10 shrink-0 whitespace-nowrap rounded-full px-4 text-sm font-semibold transition-[background-color,color,box-shadow]",
                on
                  ? "bg-gradient-to-b from-[#ff6a55] to-[#d23420] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_8px_18px_-10px_rgba(210,52,32,0.7)]"
                  : "text-zinc-400 hover:bg-orange-500/5 hover:text-zinc-100"
              )}
            >
              {b.title}
            </button>
          );
        })}
      </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4" role="tablist">
        {stateCards.map((c) => {
          const on = c.key === state;
          return (
            <button
              key={c.key}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => {
                setState(c.key);
                setPage(1);
              }}
              className={cn("min-w-0 rounded-3xl text-left transition-transform active:scale-[0.98]", on && "ring-2 ring-orange-500 ring-offset-2 ring-offset-transparent")}
            >
              <StatCard title={c.title} value={c.value} icon={c.icon} tone={c.tone} />
            </button>
          );
        })}
      </div>

      {((error && !kept.shown) || (kept.shown && "error" in kept.shown && !kept.stale)) && (
        <p role="alert" className="rounded-2xl bg-red-500/10 px-4 py-3 text-sm text-red-600">{t("Could not load. Please try again.")}</p>
      )}
      {ok?.cut && <p className="rounded-2xl bg-amber-500/10 px-4 py-3 text-sm font-medium text-amber-700">{t("This day has very many entries; only the first ones are shown.")}</p>}

      <div ref={listRef} className="relative scroll-mt-4 space-y-5 sm:space-y-6" aria-busy={kept.stale}>
      {/* Refreshing: a small floating sign (it never pushes the list down) */}
      {kept.stale && (
        <span className="absolute -top-3 right-2 z-10 flex h-8 w-8 items-center justify-center rounded-full bg-white shadow-card">
          <Loader2 className="h-4 w-4 animate-spin text-orange-500" aria-label={t("Loading…")} />
        </span>
      )}
      {ok && shown.length === 0 && <p className="glass-card rounded-3xl px-5 py-8 text-center text-base font-medium text-zinc-400">{t("No coolies here.")}</p>}

      {pageRows.length > 0 && (
        <ul className={cn("space-y-3 transition-opacity", kept.stale && "opacity-60")}>
          {pageRows.map((r) => {
            const def = REGISTER_BY_KEY[r.book as RegisterKey];
            return (
              <li key={rowKey(r)} className={cn("glass-card flex flex-wrap items-center gap-x-3 gap-y-3 rounded-3xl p-3 sm:gap-x-4 sm:p-4", picked.has(rowKey(r)) && "ring-2 ring-orange-500")}>
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={picked.has(rowKey(r))}
                  aria-label={t("Select")}
                  onClick={() => toggle(r)}
                  className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl"
                >
                  <span className={cn("flex h-7 w-7 items-center justify-center rounded-lg border-2 transition-colors", picked.has(rowKey(r)) ? "border-orange-500 bg-orange-500 text-white" : "border-zinc-400 bg-white text-transparent")}>
                    <Check className="h-5 w-5" aria-hidden="true" />
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setOpenRecord({ key: r.book, id: r.entryId, date: date })}
                  className="group flex min-w-0 flex-1 basis-60 items-center gap-3 text-left transition-transform duration-200 active:scale-[0.99]"
                >
                  <span className="icon-tile flex h-11 min-w-11 shrink-0 items-center justify-center rounded-2xl px-2 text-base font-bold tabular-nums">
                    {r.no ?? <HardHat className="h-5 w-5" aria-hidden="true" />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block break-words text-base font-semibold leading-snug text-zinc-100">{r.name}</span>
                    <span className="mt-0.5 block break-words text-sm text-zinc-400">
                      {[r.contractor, def ? t(def.title) : null, r.inTime ? `${t("In")} ${r.inTime}` : null].filter(Boolean).join(" · ")}
                    </span>
                    {r.paid && (
                      <span className="mt-0.5 block text-sm font-medium text-zinc-500">
                        {r.paid.by ? t("Paid by {name}", { name: r.paid.by }) : t("Paid")} · {formatInstant(r.paid.at)}
                      </span>
                    )}
                  </span>
                  <ChevronRight className="h-5 w-5 shrink-0 text-orange-500 transition-transform duration-200 group-hover:translate-x-0.5" aria-hidden="true" />
                </button>
                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  {r.outTime ? (
                    <span className="inline-flex items-center rounded-lg border-[1.5px] border-sky-500/50 bg-sky-500/10 px-3 py-1.5 text-sm font-bold tabular-nums text-sky-700">{t("Out {time}", { time: r.outTime })}</span>
                  ) : (
                    <span className="inline-flex items-center rounded-lg border-[1.5px] border-amber-500/60 bg-amber-500/15 px-3 py-1.5 text-sm font-bold text-amber-700">{t("Inside")}</span>
                  )}
                  {r.paid ? (
                    <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-sm font-bold tabular-nums text-white">
                      <BadgeCheck className="h-4 w-4" aria-hidden="true" />
                      {r.paid.amount !== null ? t("Paid ₹{amount}", { amount: r.paid.amount }) : t("Paid")}
                    </span>
                  ) : (
                    <span className="inline-flex items-center rounded-lg border-[1.5px] border-amber-500/60 bg-amber-500/15 px-3 py-1.5 text-sm font-bold text-amber-700">{t("Not paid")}</span>
                  )}
                  {canOut && !r.outTime && (
                    <button type="button" onClick={() => openDialog("out", [r])} className="inline-flex h-10 items-center gap-1.5 rounded-full bg-gradient-to-b from-[#ff6a55] to-[#d23420] px-4 text-sm font-bold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.35)] active:scale-[0.97]">
                      <LogOut className="h-4 w-4" aria-hidden="true" /> {t("Mark Out")}
                    </button>
                  )}
                  {canPay && !r.paid && (
                    <button type="button" onClick={() => openDialog("pay", [r])} className="inline-flex h-10 items-center gap-1.5 rounded-full bg-gradient-to-b from-[#34d399] to-[#059669] px-4 text-sm font-bold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.35)] active:scale-[0.97]">
                      <Wallet className="h-4 w-4" aria-hidden="true" /> {t("Paid")} ✓
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {ok && <PagerBar page={page} pageSize={PAGE_SIZE} total={shown.length} onPageChange={goPage} itemLabel={t("coolies")} />}
      </div>
      <p className="px-1 text-xs text-zinc-500">
        {canPay ? t("Tick coolies to mark them Out or paid.") : canOut ? t("Tick coolies to mark them Out. The Civil Engineer marks them paid.") : t("The Civil Engineer marks coolies paid in the record.")}
      </p>

      {notice && (
        <div role="status" className={cn("fixed inset-x-4 top-4 z-50 mx-auto flex max-w-md items-start gap-3 rounded-2xl border bg-white p-4 shadow-card", notice.tone === "ok" ? "border-emerald-500/40" : "border-amber-500/50")}>
          {notice.tone === "ok" ? <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" aria-hidden="true" /> : <TriangleAlert className="h-5 w-5 shrink-0 text-amber-600" aria-hidden="true" />}
          <p className="min-w-0 flex-1 break-words text-sm font-semibold text-zinc-100">{notice.text}</p>
          <button type="button" aria-label={t("Clear")} onClick={() => setNotice(null)} className="shrink-0 text-zinc-400"><X className="h-4 w-4" aria-hidden="true" /></button>
        </div>
      )}

      {pickedRows.length > 0 && (
        <div className="sticky bottom-4 z-30 flex flex-wrap items-center gap-2 rounded-3xl border border-orange-500/30 bg-white p-3 shadow-card">
          <p className="px-2 text-base font-bold text-zinc-100">{t("{n} selected", { n: pickedRows.length })}</p>
          <button
            type="button"
            disabled={shown.length === 0 || allShownPicked}
            onClick={() => setPicked((cur) => new Set([...cur, ...shown.map(rowKey)]))}
            className="h-10 rounded-full border border-zinc-300 bg-white px-4 text-sm font-semibold text-zinc-200 disabled:opacity-50"
          >
            {t("Select all")}
          </button>
          <span className="flex-1" />
          {canOut && outable.length > 0 && (
            <button type="button" onClick={() => openDialog("out", outable)} className="inline-flex h-10 items-center gap-1.5 rounded-full bg-gradient-to-b from-[#ff6a55] to-[#d23420] px-4 text-sm font-bold text-white active:scale-[0.97]">
              <LogOut className="h-4 w-4" aria-hidden="true" /> {t("Mark selected Out")}
            </button>
          )}
          {canPay && payable.length > 0 && (
            <button type="button" onClick={() => openDialog("pay", payable)} className="inline-flex h-10 items-center gap-1.5 rounded-full bg-gradient-to-b from-[#34d399] to-[#059669] px-4 text-sm font-bold text-white active:scale-[0.97]">
              <Wallet className="h-4 w-4" aria-hidden="true" /> {t("Mark selected paid")}
            </button>
          )}
          <button type="button" onClick={() => setPicked(new Set())} className="inline-flex h-10 items-center gap-1.5 rounded-full border border-zinc-300 bg-white px-4 text-sm font-semibold text-zinc-200">
            <X className="h-4 w-4" aria-hidden="true" /> {t("Clear")}
          </button>
        </div>
      )}

      <Modal open={!!dialog} onClose={() => !busy && setDialog(null)} title={dialog?.kind === "pay" ? t("Mark paid") : t("Mark Out")}>
        {dialog && (
          <div className="space-y-4">
            <ul className="max-h-40 space-y-1 overflow-y-auto rounded-2xl border border-zinc-200 bg-white p-3 text-sm font-semibold text-zinc-100">
              {dialog.rows.map((r) => (
                <li key={rowKey(r)} className="break-words">{[r.no, r.name].filter(Boolean).join(" · ")}</li>
              ))}
            </ul>
            {dialog.kind === "pay" && (
              <>
                <label className="block space-y-1.5">
                  <span className="text-sm font-bold text-zinc-100">
                    {dialog.rows.length > 1 ? t("Amount each (₹)") : t("Amount (₹)")} <span className="font-medium text-zinc-500">({t("optional")})</span>
                  </span>
                  <input type="number" inputMode="decimal" min={0} value={amount} onChange={(e) => setAmount(e.target.value)} className={FIELD} />
                </label>
                {Number(amount) > 0 && dialog.rows.length > 1 && (
                  <p className="text-sm font-bold text-emerald-700">{t("Total ₹{amount}", { amount: Math.round(Number(amount) * dialog.rows.length * 100) / 100 })}</p>
                )}
                <div className="space-y-1.5">
                  <span className="text-sm font-bold text-zinc-100">{t("Mode")}</span>
                  <div className="flex flex-wrap gap-2">
                    {BILL_PAY_MODES.map((m) => (
                      <button
                        key={m}
                        type="button"
                        aria-pressed={mode === m}
                        onClick={() => setMode(m)}
                        className={cn("h-10 rounded-full px-4 text-sm font-semibold", mode === m ? "bg-gradient-to-b from-[#34d399] to-[#059669] text-white" : "border border-zinc-300 bg-white text-zinc-300")}
                      >
                        {t(m)}
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}
            <label className="block space-y-1.5">
              <span className="text-sm font-bold text-zinc-100">
                {t("Remark")} {dialog.kind === "out" ? <span className="text-orange-500">*</span> : <span className="font-medium text-zinc-500">({t("optional")})</span>}
              </span>
              <textarea
                value={remark}
                rows={2}
                maxLength={dialog.kind === "out" ? 200 : 300}
                placeholder={dialog.kind === "out" ? t("Why do they go out now?") : undefined}
                onChange={(e) => setRemark(e.target.value)}
                className={cn(FIELD, "h-auto min-h-[72px] resize-none py-3")}
              />
            </label>
            {formError && (
              <div role="alert" className="flex items-start gap-2 rounded-2xl border border-red-500/40 bg-white p-3 shadow-card">
                <TriangleAlert className="h-5 w-5 shrink-0 text-red-600" aria-hidden="true" />
                <p className="text-sm font-semibold text-zinc-100">{registerMessage(t, formError)}</p>
              </div>
            )}
            <div className="grid grid-cols-2 gap-2">
              <button type="button" disabled={busy} onClick={() => setDialog(null)} className="h-12 rounded-full border border-zinc-300 bg-white text-base font-bold text-zinc-200 disabled:opacity-60">
                {t("Cancel")}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void save()}
                className={cn("flex h-12 items-center justify-center gap-2 rounded-full text-base font-bold text-white disabled:opacity-60", dialog.kind === "pay" ? "bg-gradient-to-b from-[#34d399] to-[#059669]" : "bg-gradient-to-b from-[#ff6a55] to-[#d23420]")}
              >
                {busy ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> : dialog.kind === "pay" ? <CheckCircle2 className="h-5 w-5" aria-hidden="true" /> : <LogOut className="h-5 w-5" aria-hidden="true" />}
                {dialog.kind === "pay" ? t("Mark paid") : t("Mark Out")}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
