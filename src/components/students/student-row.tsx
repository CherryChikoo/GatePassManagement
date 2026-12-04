"use client";

import React, { useState } from "react";
import { useLiteReveal, LiteFold, foldOuter, foldInner } from "@/components/ui/collapse";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { dt } from "@/components/ui/data-table";
import { ordinal } from "@/lib/students/study";
import { getDepartmentCode } from "@/lib/constants";

/** One colour per study year, so a list of students reads by year at a glance */
export const YEAR_COLOR = [
  { tile: "bg-sky-500/10 text-sky-700", pill: "bg-sky-50 text-sky-800 ring-sky-300/70" },
  { tile: "bg-emerald-500/10 text-emerald-700", pill: "bg-emerald-50 text-emerald-800 ring-emerald-300/70" },
  { tile: "bg-amber-500/15 text-amber-800", pill: "bg-amber-50 text-amber-800 ring-amber-300/70" },
  { tile: "bg-violet-500/10 text-violet-700", pill: "bg-violet-50 text-violet-800 ring-violet-300/70" },
];

export function yearColorOf(year: number | null | undefined) {
  return year ? YEAR_COLOR[(year - 1) % YEAR_COLOR.length] : null;
}

export function initialsOf(name: string | undefined | null, fallback = "ST") {
  const v = (name || "")
    .split(" ")
    .filter(Boolean)
    .map((n) => n[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
  return v || fallback;
}

const rollChip =
  "shrink-0 rounded-md bg-zinc-950 px-1.5 py-0.5 font-mono text-[11px] font-semibold tracking-wide text-zinc-100 ring-1 ring-inset ring-zinc-800";

/** Two clear lines: name (+ Disabled) / roll chip, year pill, Dept · Section, hosteller or day pill */
export function StudentHead({ s, large }: { s: any; large?: boolean }) {
  const yc = yearColorOf(s.year);
  const dept = getDepartmentCode(s.department) || s.department;
  const where = [dept, s.section ? `Sec ${s.section}` : null].filter(Boolean).join(" · ");
  const active = s.profile?.active !== false;
  return (
    <>
      <span
        className={cn(
          "flex shrink-0 items-center justify-center rounded-2xl font-semibold",
          large ? "h-12 w-12 text-base" : "h-11 w-11 text-sm",
          yc ? yc.tile : "bg-orange-500/10 text-[#d23420]"
        )}
      >
        {initialsOf(s.profile?.name)}
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex min-w-0 items-center gap-2">
          <span className="min-w-0 truncate text-sm font-semibold text-zinc-100">{s.profile?.name || "Student"}</span>
          {!active && (
            <span className="shrink-0 rounded-full bg-red-50 px-2 py-0.5 text-[10px] font-semibold text-red-700 ring-1 ring-inset ring-red-300/70">
              Disabled
            </span>
          )}
        </span>
        <span className="mt-1 flex min-w-0 flex-wrap items-center gap-1.5 text-xs font-medium text-zinc-300">
          {s.studentRoll && <span className={rollChip}>{s.studentRoll}</span>}
          {yc && s.year && (
            <span className={cn("shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset", yc.pill)}>
              {ordinal(s.year)} Year
            </span>
          )}
          {where && <span className="min-w-0 truncate">{where}</span>}
          <span
            className={cn(
              "shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset",
              s.studentType === "HOSTELLER"
                ? "bg-amber-50 text-amber-800 ring-amber-300/70"
                : "bg-zinc-950 text-zinc-300 ring-zinc-800"
            )}
          >
            {s.studentType === "HOSTELLER" ? "Hosteler" : "Day"}
          </span>
        </span>
      </span>
    </>
  );
}

/**
 * Phone / tablet row. It keeps its own open state, so a tap redraws only this row at once.
 * The details are built only while open and fade in lightly (no height animation).
 */
export function TapRow({ head, details }: { head: React.ReactNode; details: () => React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <li className={cn(open && "bg-orange-500/[0.03]")}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex w-full min-w-0 items-center gap-3 px-4 py-3.5 text-left active:bg-zinc-950 sm:px-5 [@media(hover:hover)]:hover:bg-zinc-950/70"
      >
        {head}
        <span className="flex shrink-0 items-center">
          <ChevronDown className={cn("h-4 w-4 text-zinc-500", open && "rotate-180 text-orange-500")} aria-hidden="true" />
        </span>
      </button>
      <RowDetails open={open}>{details}</RowDetails>
    </li>
  );
}

/**
 * Table row with its own open state: the row and its details row are drawn together,
 * the details only while open, fading in lightly.
 */
export function TapTableRow({
  cells,
  colSpan,
  details,
}: {
  cells: (open: boolean, toggle: () => void) => React.ReactNode;
  colSpan: number;
  details: () => React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const toggle = () => setOpen((v) => !v);
  return (
    <>
      <tr
        onClick={toggle}
        aria-expanded={open}
        className={cn(dt.trClickable, "select-none", open && "[&>td]:bg-zinc-950/70 [&>td]:border-b-0")}
      >
        {cells(open, toggle)}
      </tr>
      <TableDetails open={open} colSpan={colSpan}>{details}</TableDetails>
    </>
  );
}

/** A phone row's details: fade in on open, fade out on close */
function RowDetails({ open, children }: { open: boolean; children: () => React.ReactNode }) {
  return <LiteFold open={open}>{children}</LiteFold>;
}

/** A table row's details (its own row under it): fade in on open, fade out on close */
function TableDetails({ open, colSpan, children }: { open: boolean; colSpan: number; children: () => React.ReactNode }) {
  const { shown, closing } = useLiteReveal(open);
  if (!shown) return null;
  return (
    <tr>
      <td colSpan={colSpan} className="p-0">
        {/* Folds its height away on close (the rows below glide up, no jump) */}
        <div className={foldOuter(closing)}>
          <div className={foldInner(closing)}>
            <div className="pb-3">
              <div className="rounded-b-2xl bg-zinc-950/70 px-4 pb-5 pt-1 sm:px-5">{children()}</div>
            </div>
          </div>
        </div>
      </td>
    </tr>
  );
}
