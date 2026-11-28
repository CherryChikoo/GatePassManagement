/**
 * Coolie payments: one small supplement row (kind "PAYMENT") per coolie per
 * entry, saved by the Civil Engineer. Pure helpers, safe for the browser.
 */
export const PAYMENT_KIND = "PAYMENT";

export type CooliePayment = {
  index: number;
  amount: number | null;
  mode: string;
  remark: string | null;
  /** The working day the payment is for */
  date: string;
  by: string;
  at: string;
};

type Supp = { kind: string; data: unknown; createdAt: Date | string; recordedByName?: string | null };

/** The payments made on an entry, by the coolie's row number (the first one counts) */
export function coolieSupplementPayments(supplements: Supp[]): Map<number, CooliePayment> {
  const out = new Map<number, CooliePayment>();
  const sorted = supplements
    .filter((s) => s.kind === PAYMENT_KIND)
    .sort((a, b) => +new Date(a.createdAt) - +new Date(b.createdAt));
  for (const s of sorted) {
    const d = (s.data ?? {}) as Record<string, unknown>;
    const index = Number(d.index);
    if (d.group !== "workers" || !Number.isInteger(index) || out.has(index)) continue;
    out.set(index, {
      index,
      amount: typeof d.amount === "number" ? d.amount : null,
      mode: typeof d.mode === "string" ? d.mode : "",
      remark: typeof d.remark === "string" && d.remark ? d.remark : null,
      date: typeof d.date === "string" ? d.date : "",
      by: s.recordedByName ?? "",
      at: new Date(s.createdAt).toISOString(),
    });
  }
  return out;
}
