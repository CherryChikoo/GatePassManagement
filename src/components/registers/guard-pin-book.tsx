"use client";

/**
 * Guard PIN Book (Head Security, Admin): gate tablet set-up, each guard's
 * Set / Change PIN (with a typed remark), and the history of PIN changes.
 * PINs are never shown or kept here. Updates live on the reg:GUARD_PINS ping.
 */
import { Loader2 } from "lucide-react";
import { useT } from "@/components/providers/language-provider";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useGateData } from "@/lib/gate-cache";
import { getGuardPinBook } from "@/server/actions/gate-tablet";
import { formatInstant } from "./format";
import { GateTabletPanel, SetPinButton } from "./gate-tablet-panel";

const LIVE = ["reg:GUARD_PINS"];
type Book =
  | { error: string }
  | { success: true; canSet: boolean; guards: { id: string; name: string; hasPin: boolean }[]; history: { id: string; guard: string; by: string; at: string; remark: string }[] };

export function GuardPinBook() {
  const t = useT();
  const { data, error, loading, reload } = useGateData<Book>("guard-pin-book", () => getGuardPinBook() as Promise<Book>, LIVE);
  const problem = error ?? (data && "error" in data ? data.error : null);
  const book = data && "success" in data ? data : null;

  return (
    <div className="space-y-5">
      <GateTabletPanel />
      {loading && !book && !problem ? (
        <div className="flex justify-center py-8">
          <Loader2 className="h-7 w-7 animate-spin text-orange-500" />
        </div>
      ) : problem && !book ? (
        <Card>
          <CardContent className="space-y-3 p-4 sm:p-5">
            <p role="alert" className="text-base font-semibold text-red-600">{t(problem)}</p>
            <Button type="button" variant="outline" className="h-12" onClick={() => void reload()}>
              {t("Try again")}
            </Button>
          </CardContent>
        </Card>
      ) : book ? (
        <>
          <Card>
            <CardContent className="space-y-2 p-4 sm:p-5">
              <p className="text-lg font-semibold text-zinc-100">{t("Guard PINs")}</p>
              {book.guards.length === 0 ? (
                <p className="text-base text-zinc-400">{t("No guards found")}</p>
              ) : (
                book.guards.map((g) => (
                  <div key={g.id} className="flex items-center justify-between gap-3 rounded-2xl bg-zinc-950 px-4 py-2.5">
                    <span className="min-w-0 truncate text-base font-medium text-zinc-100">{g.name}</span>
                    <SetPinButton staffId={g.id} name={g.name} hasPin={g.hasPin} onDone={() => void reload()} />
                  </div>
                ))
              )}
            </CardContent>
          </Card>
          <Card>
            <CardContent className="space-y-2 p-4 sm:p-5">
              <p className="text-lg font-semibold text-zinc-100">{t("PIN changes")}</p>
              {book.history.length === 0 ? (
                <p className="text-base text-zinc-400">{t("No PIN changes yet")}</p>
              ) : (
                book.history.map((h) => (
                  <div key={h.id} className="rounded-2xl bg-zinc-950 px-4 py-3">
                    <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                      <p className="text-base font-semibold text-zinc-100">{h.guard}</p>
                      <p className="text-sm text-zinc-400">{formatInstant(h.at)}</p>
                    </div>
                    <p className="text-sm text-zinc-300">{t("Changed by")}: {h.by}</p>
                    <p className="whitespace-pre-wrap break-words text-base text-zinc-100">{h.remark === "Changed by the guard" ? t(h.remark) : h.remark}</p>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </>
      ) : null}
    </div>
  );
}
