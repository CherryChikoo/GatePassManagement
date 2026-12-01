"use client";

import { CalendarDays, Home, Layers, ToggleLeft, X } from "lucide-react";
import { FilterSelect } from "@/components/ui/filter-select";
import { ordinal } from "@/lib/students/study";

export type StudentFilterValues = { year: string; section: string; type: string; status: string };
export const NO_STUDENT_FILTERS: StudentFilterValues = { year: "ALL", section: "ALL", type: "ALL", status: "ALL" };

const SECTIONS = ["A", "B", "C", "D", "E", "F", "G", "H"];

/** Year · Section · Day/Hostel · Status for a students list (run on the server, over all pages) */
export function StudentFilters({
  value,
  onChange,
  showType = true,
}: {
  value: StudentFilterValues;
  onChange: (next: StudentFilterValues) => void;
  showType?: boolean;
}) {
  const set = (k: keyof StudentFilterValues) => (v: string) => onChange({ ...value, [k]: v });
  const anyOn = Object.values(value).some((v) => v !== "ALL");
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-2">
      <FilterSelect icon={<CalendarDays />} label="Year" value={value.year} onChange={set("year")} className="w-[calc(50%-4px)] sm:w-40">
        <option value="ALL">Year</option>
        {[1, 2, 3, 4].map((y) => (
          <option key={y} value={String(y)}>
            {ordinal(y)} Year
          </option>
        ))}
      </FilterSelect>
      <FilterSelect icon={<Layers />} label="Section" value={value.section} onChange={set("section")} className="w-[calc(50%-4px)] sm:w-40">
        <option value="ALL">Section</option>
        {SECTIONS.map((s) => (
          <option key={s} value={s}>
            Sec {s}
          </option>
        ))}
        <option value="NONE">No section</option>
      </FilterSelect>
      {showType && (
        <FilterSelect icon={<Home />} label="Day / Hostel" value={value.type} onChange={set("type")} className="w-[calc(50%-4px)] sm:w-48">
          <option value="ALL">Day / Hostel</option>
          <option value="DAY_SCHOLAR">Day scholars</option>
          <option value="HOSTELLER">Hostellers</option>
        </FilterSelect>
      )}
      <FilterSelect icon={<ToggleLeft />} label="Status" value={value.status} onChange={set("status")} className="w-[calc(50%-4px)] sm:w-40">
        <option value="ALL">Status</option>
        <option value="ACTIVE">Active</option>
        <option value="DISABLED">Disabled</option>
      </FilterSelect>
      {anyOn && (
        <button
          type="button"
          onClick={() => onChange(NO_STUDENT_FILTERS)}
          className="inline-flex h-11 items-center gap-1.5 rounded-full px-4 text-sm font-semibold text-orange-600 hover:bg-orange-500/10"
        >
          <X className="h-4 w-4" aria-hidden="true" /> Clear
        </button>
      )}
    </div>
  );
}

/** The filters as server params ("ALL" left out) */
export function studentFilterParams(f: StudentFilterValues) {
  return {
    ...(f.year !== "ALL" ? { year: f.year } : {}),
    ...(f.section !== "ALL" ? { section: f.section } : {}),
    ...(f.type !== "ALL" ? { studentType: f.type } : {}),
    ...(f.status !== "ALL" ? { status: f.status } : {}),
  };
}
