"use client";

import { useRef, useState } from "react";
import { SearchBox, ToolbarDate, useKeepPrevious, scrollListIntoView } from "@/components/ui/search-box";
import { useDebounced } from "@/hooks/use-paged-list";
import { RecordPopup } from "@/components/registers/register-pages";
import { Loader2, BadgeCheck, ChevronRight, HardHat, Users, Wallet } from "lucide-react";
import { useT } from "@/components/providers/language-provider";
import { StatCard } from "@/components/ui/primitives";
import { PagerBar } from "@/components/ui/pager-bar";
import { formatInstant } from "@/components/registers/format";
import { slugForKey } from "@/lib/registers/custom";
import { COOLIE_BOOKS, REGISTER_BY_KEY, type RegisterKey } from "@/lib/registers/definitions";
import type { CoolieDay } from "@/server/actions/registers";
import { useGateData } from "@/lib/gate-cache";
import { callGate } from "@/lib/gate-call";
import { useLiveTopics } from "@/lib/realtime/live";
import { cn } from "@/lib/utils";

// A save in either coolie book (Security's entry or Out, or a payment) refreshes the day
const LIVE = COOLIE_BOOKS.map((k) => `reg:${k}`);
const PAGE_SIZE = 30;
const FIELD = "flex h-12 w-full rounded-2xl border-[1.5px] border-zinc-600 bg-zinc-950 px-4 text-base text-zinc-100 outline-none focus:border-orange-500 focus:bg-zinc-900";
const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });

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
  const { data, error } = useGateData<CoolieDay>(`estate-coolies|${date}`, () => callGate("getCoolieDay", [date], 15_000) as Promise<CoolieDay>, LIVE);
  // Keeps the live connection open on this screen (the day refreshes by itself)
  useLiveTopics(LIVE, () => {});
  const kept = useKeepPrevious(data);
  const ok = kept.shown && "success" in kept.shown ? kept.shown : null;
  const listRef = useRef<HTMLDivElement>(null);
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
  const pageRows = shown.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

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
        <ToolbarDate value={date} max={today()} onChange={(v) => { setDate(v); setPage(1); }} />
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
              <li key={`${r.entryId}-${r.index}`}>
                <button
                  type="button"
                  onClick={() => setOpenRecord({ key: r.book, id: r.entryId, date: date })}
                  className="w-full text-left glass-card group flex items-center gap-3 rounded-3xl p-4 transition-transform duration-200 active:scale-[0.99] sm:gap-4 sm:p-5"
                >
                  <span className="icon-tile flex h-11 min-w-11 shrink-0 items-center justify-center rounded-2xl px-2 text-base font-bold tabular-nums">
                    {r.no ?? <HardHat className="h-5 w-5" aria-hidden="true" />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block break-words text-base font-semibold leading-snug text-zinc-100">{r.name}</span>
                    <span className="mt-0.5 block break-words text-sm text-zinc-400">
                      {[r.contractor, def ? t(def.title) : null, r.inTime ? `${t("In")} ${r.inTime}` : null, r.outTime ? `${t("Out")} ${r.outTime}` : null].filter(Boolean).join(" · ")}
                    </span>
                    {r.paid && (
                      <span className="mt-0.5 block text-sm font-medium text-zinc-500">
                        {r.paid.by ? t("Paid by {name}", { name: r.paid.by }) : t("Paid")} · {formatInstant(r.paid.at)}
                      </span>
                    )}
                  </span>
                  {r.paid ? (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-base font-bold tabular-nums text-white">
                      <BadgeCheck className="h-4 w-4" aria-hidden="true" /> {t("Paid")}
                      {r.paid.amount !== null && ` ₹${r.paid.amount}`}
                    </span>
                  ) : (
                    <span className="inline-flex shrink-0 items-center rounded-lg border-[1.5px] border-amber-500/60 bg-amber-500/15 px-3 py-1.5 text-base font-bold text-amber-700">
                      {t("Not paid")}
                    </span>
                  )}
                  <ChevronRight className="h-5 w-5 shrink-0 text-orange-500 transition-transform duration-200 group-hover:translate-x-0.5" aria-hidden="true" />
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {ok && <PagerBar page={page} pageSize={PAGE_SIZE} total={shown.length} onPageChange={goPage} itemLabel={t("coolies")} />}
      </div>
      <p className="px-1 text-xs text-zinc-500">
        {canPay ? t("Open the record to mark coolies paid.") : t("The Civil Engineer marks coolies paid in the record.")}
      </p>
    </div>
  );
}
