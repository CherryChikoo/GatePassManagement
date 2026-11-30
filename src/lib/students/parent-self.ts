/**
 * Rules for a student filling in their own parents' / guardian details
 * (Settings). Shared by the form (browser) and the server action.
 */
import { parentDetailsProblem } from "@/lib/students/parents";

export const SELF_PARENT_KEYS = [
  "fatherName",
  "fatherPhone",
  "motherName",
  "motherPhone",
  "guardianName",
  "guardianRelation",
  "guardianPhone",
  "homeAddress",
] as const;
export type SelfParentKey = (typeof SELF_PARENT_KEYS)[number];
export type SelfParent = Record<SelfParentKey, string>;

export const PHONE_KEYS = ["fatherPhone", "motherPhone", "guardianPhone"] as const;

/** 10-digit Indian mobile (spaces, dashes, +91 / 0 removed), or null when it is not one */
export function indianMobile(raw: string | null | undefined): string | null {
  let d = (raw ?? "").replace(/\D/g, "");
  if (d.length === 12 && d.startsWith("91")) d = d.slice(2);
  else if (d.length === 11 && d.startsWith("0")) d = d.slice(1);
  return /^[6-9][0-9]{9}$/.test(d) ? d : null;
}

const has = (v: string) => v.trim().length > 0;

/**
 * First problem with what the student typed, or null.
 * `saved` = the numbers already stored (locked: the student cannot change them).
 */
export function selfParentProblem(
  v: SelfParent,
  guardianOn: boolean,
  ownPhone: string | null | undefined,
  saved: Partial<Record<SelfParentKey, string | null>>
): string | null {
  const own = indianMobile(ownPhone);
  const lockedNow = (k: SelfParentKey) => has(saved[k] ?? "");
  for (const k of PHONE_KEYS) {
    if (lockedNow(k)) continue;
    if (guardianOn === false && k === "guardianPhone") continue;
    if (has(v[k])) {
      const m = indianMobile(v[k]);
      if (!m) return "Enter a 10-digit mobile number starting with 6, 7, 8 or 9";
      if (own && m === own) return "A parent's mobile cannot be your own mobile number";
    }
  }
  if (!has(v.fatherPhone) && !has(v.motherPhone)) return "Enter the father's or the mother's mobile number";
  if (guardianOn) {
    if (!has(v.guardianName)) return "Enter the guardian's name";
    if (!has(v.guardianRelation)) return "Enter how the guardian is related to you";
    if (!has(v.guardianPhone)) return "Enter the guardian's mobile number";
  }
  return parentDetailsProblem(v, false);
}
