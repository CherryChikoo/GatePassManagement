"use client";

/**
 * Coolie books, on a record (Civil Engineer / Estate Manager): the coolies ticked
 * in the list can be marked Out on their own (remark required) or paid (Civil
 * Engineer: amount optional, how, remark optional). One bar under the list.
 */
import { useState } from "react";
import { CheckCircle2, Loader2, LogOut, Wallet, X } from "lucide-react";
import { useT } from "@/components/providers/language-provider";
import { BILL_PAY_MODES } from "@/lib/registers/definitions";
import { cn } from "@/lib/utils";
import { registerMessage } from "./localize";

export type CoolieForm = "out" | "pay" | null;

const field =
  "flex h-12 w-full rounded-2xl border-[1.5px] border-zinc-600 bg-zinc-950 px-4 text-base text-zinc-100 outline-none focus:border-orange-500 focus:bg-zinc-900";

export function CoolieBar({
  picked,
  form,
  setForm,
  canOut,
  canPay,
  onOut,
  onPay,
  onClear,
}: {
  /** Row numbers ticked */
  picked: number[];
  form: CoolieForm;
  setForm: (f: CoolieForm) => void;
  /** Every ticked coolie is still inside and this login may mark Out */
  canOut: boolean;
  /** Every ticked coolie is unpaid and this login may mark paid */
  canPay: boolean;
  onOut?: (remark: string) => Promise<string | null>;
  onPay?: (input: { amount: string; mode: string; remark: string }) => Promise<string | null>;
  onClear: () => void;
}) {
  const t = useT();
  const [remark, setRemark] = useState("");
  const [amount, setAmount] = useState("");
  const [how, setHow] = useState<string>(BILL_PAY_MODES[0]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (picked.length === 0) return null;

  const run = async (fn: () => Promise<string | null>) => {
    setBusy(true);
    setError(null);
    const err = await fn();
    setBusy(false);
    if (err) return setError(err);
    setRemark("");
    setAmount("");
    setForm(null);
    onClear();
  };
  const close = () => {
    setForm(null);
    setError(null);
  };

  return (
    <section className="space-y-3 rounded-2xl border-[1.5px] border-orange-500/60 bg-orange-50 p-4 shadow-card">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-base font-bold text-zinc-100">
          {t("{n} selected", { n: picked.length })}
        </p>
        <button
          type="button"
          onClick={() => {
            close();
            onClear();
          }}
          className="inline-flex h-10 items-center gap-1.5 rounded-full border border-zinc-600 bg-white px-4 text-sm font-semibold text-zinc-200 hover:bg-zinc-950"
        >
          <X className="h-4 w-4" aria-hidden="true" /> {t("Clear")}
        </button>
      </div>

      {form === null && (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {onOut && canOut && (
            <button
              type="button"
              onClick={() => setForm("out")}
              className="flex h-12 items-center justify-center gap-2 rounded-full bg-sky-600 text-base font-bold text-white hover:bg-sky-700 active:scale-[0.98]"
            >
              <LogOut className="h-5 w-5" aria-hidden="true" /> {t("Mark selected Out")}
            </button>
          )}
          {onPay && canPay && (
            <button
              type="button"
              onClick={() => setForm("pay")}
              className="flex h-12 items-center justify-center gap-2 rounded-full bg-emerald-600 text-base font-bold text-white hover:bg-emerald-700 active:scale-[0.98]"
            >
              <Wallet className="h-5 w-5" aria-hidden="true" /> {t("Mark selected paid")}
            </button>
          )}
          {!(onOut && canOut) && !(onPay && canPay) && (
            <p className="text-sm font-medium text-zinc-400 sm:col-span-2">{t("Nothing can be done for this mix of coolies (some are already out or paid).")}</p>
          )}
        </div>
      )}

      {form === "out" && onOut && (
        <div className="space-y-3">
          <label className="block space-y-1.5">
            <span className="text-sm font-bold text-zinc-100">
              {t("Remark")} <span className="text-orange-500">*</span>
            </span>
            <textarea
              value={remark}
              rows={2}
              maxLength={200}
              autoFocus
              placeholder={t("Why do they go out now?")}
              onChange={(e) => setRemark(e.target.value)}
              className={cn(field, "h-auto min-h-[72px] resize-none py-3")}
            />
          </label>
          {error && <p role="alert" className="rounded-xl border-2 border-red-500 bg-red-50 px-3 py-2 text-base font-bold text-red-700">{registerMessage(t, error)}</p>}
          <div className="grid grid-cols-2 gap-2">
            <button type="button" disabled={busy} onClick={close} className="h-12 rounded-full border-2 border-red-500 bg-red-50 text-base font-bold text-red-600 hover:bg-red-100 disabled:opacity-60">
              {t("Cancel")}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                if (!remark.trim()) return setError("Remark: enter why they go out now");
                void run(() => onOut(remark.trim()));
              }}
              className="flex h-12 items-center justify-center gap-2 rounded-full bg-sky-600 text-base font-bold text-white hover:bg-sky-700 disabled:opacity-60"
            >
              {busy ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> : <LogOut className="h-5 w-5" aria-hidden="true" />} {t("Mark Out")}
            </button>
          </div>
        </div>
      )}

      {form === "pay" && onPay && (
        <div className="space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block space-y-1.5">
              <span className="text-sm font-bold text-zinc-100">
                {picked.length > 1 ? t("Amount each (₹)") : t("Amount (₹)")} <span className="font-medium text-zinc-500">({t("optional")})</span>
              </span>
              <input type="number" inputMode="decimal" min={0} value={amount} onChange={(e) => setAmount(e.target.value)} className={field} />
            </label>
            <label className="block space-y-1.5">
              <span className="text-sm font-bold text-zinc-100">{t("Mode")}</span>
              <select value={how} onChange={(e) => setHow(e.target.value)} className={field}>
                {BILL_PAY_MODES.map((o) => (
                  <option key={o} value={o}>
                    {t(o)}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label className="block space-y-1.5">
            <span className="text-sm font-bold text-zinc-100">
              {t("Remark")} <span className="font-medium text-zinc-500">({t("optional")})</span>
            </span>
            <textarea value={remark} rows={2} maxLength={300} onChange={(e) => setRemark(e.target.value)} className={cn(field, "h-auto min-h-[72px] resize-none py-3")} />
          </label>
          {error && <p role="alert" className="rounded-xl border-2 border-red-500 bg-red-50 px-3 py-2 text-base font-bold text-red-700">{registerMessage(t, error)}</p>}
          <div className="grid grid-cols-2 gap-2">
            <button type="button" disabled={busy} onClick={close} className="h-12 rounded-full border-2 border-red-500 bg-red-50 text-base font-bold text-red-600 hover:bg-red-100 disabled:opacity-60">
              {t("Cancel")}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void run(() => onPay({ amount, mode: how, remark: remark.trim() }))}
              className="flex h-12 items-center justify-center gap-2 rounded-full bg-emerald-600 text-base font-bold text-white hover:bg-emerald-700 disabled:opacity-60"
            >
              {busy ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> : <CheckCircle2 className="h-5 w-5" aria-hidden="true" />} {t("Mark paid")}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
