"use client";

import { useMemo, useState } from "react";
import { Check, Search, X } from "lucide-react";
import { cn } from "@/lib/utils";

export const MAX_MENTORS = 5;

type FacultyOption = { id: string; department?: string | null; profile?: { name?: string | null } | null };

/**
 * Mentors (1 or more faculty) for a student: chosen ones show as removable chips,
 * a search box finds more. With `name`, each chosen id is also sent as a hidden
 * form field (`name`), so a plain <form> / FormData carries them.
 */
export function MentorPicker({
  faculty,
  value,
  onChange,
  name,
  label = "Mentors (1 or more)",
  hint,
  max = MAX_MENTORS,
}: {
  faculty: FacultyOption[];
  value: string[];
  onChange: (ids: string[]) => void;
  name?: string;
  label?: string;
  hint?: string;
  max?: number;
}) {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const byId = useMemo(() => new Map(faculty.map((f) => [f.id, f])), [faculty]);
  const matches = useMemo(() => {
    const t = q.trim().toLowerCase();
    return faculty
      .filter((f) => !value.includes(f.id))
      .filter((f) => !t || (f.profile?.name || "").toLowerCase().includes(t) || (f.department || "").toLowerCase().includes(t))
      .slice(0, 30);
  }, [faculty, value, q]);
  const full = value.length >= max;

  return (
    <div className="sm:col-span-2">
      <span className="mb-1.5 block text-sm font-medium text-zinc-300">{label}</span>
      {name && value.map((id) => <input key={id} type="hidden" name={name} value={id} />)}
      <div className="rounded-2xl border border-zinc-800 bg-white p-2.5 focus-within:border-orange-500/50 focus-within:ring-4 focus-within:ring-orange-500/10">
        {value.length > 0 && (
          <div className="mb-2 flex flex-wrap gap-1.5">
            {value.map((id, i) => (
              <span
                key={id}
                className="inline-flex items-center gap-1 rounded-full border border-orange-500/30 bg-orange-500/[0.08] py-1 pl-3 pr-1 text-sm font-semibold text-[#b4412c]"
              >
                {byId.get(id)?.profile?.name || "Faculty"}
                {i === 0 && value.length > 1 && <span className="text-[10px] font-bold uppercase tracking-wider text-[#b4412c]/70">first</span>}
                <button
                  type="button"
                  onClick={() => onChange(value.filter((v) => v !== id))}
                  aria-label={`Remove ${byId.get(id)?.profile?.name || "mentor"}`}
                  className="flex h-6 w-6 items-center justify-center rounded-full hover:bg-orange-500/15"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </span>
            ))}
          </div>
        )}
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" aria-hidden="true" />
          <input
            type="text"
            value={q}
            disabled={full}
            onChange={(e) => {
              setQ(e.target.value);
              setOpen(true);
            }}
            onFocus={() => setOpen(true)}
            onBlur={() => setTimeout(() => setOpen(false), 150)}
            placeholder={full ? `Up to ${max} mentors` : "Search faculty to add"}
            className="h-10 w-full rounded-xl bg-transparent pl-8 pr-2 text-sm text-zinc-100 outline-none placeholder:text-zinc-500 disabled:cursor-not-allowed"
          />
        </div>
        {open && !full && (
          <ul className="mt-1.5 max-h-48 overflow-y-auto rounded-xl border border-zinc-800 bg-white">
            {matches.length === 0 && <li className="px-3 py-2 text-sm text-zinc-500">No faculty found</li>}
            {matches.map((f) => (
              <li key={f.id}>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    onChange([...value, f.id]);
                    setQ("");
                  }}
                  className={cn("flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm hover:bg-[#fff8f6]")}
                >
                  <span className="min-w-0 truncate font-medium text-zinc-100">{f.profile?.name}</span>
                  <span className="shrink-0 text-xs text-zinc-500">{f.department || "No Dept"}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      <p className="mt-1.5 flex items-center gap-1 text-xs text-zinc-500">
        <Check className="h-3 w-3" aria-hidden="true" />
        {hint ?? `Up to ${max}. The student picks one of them for each request.`}
      </p>
    </div>
  );
}

/** Every mentor name, "A, B" (older rows without the list show the single advisor); empty when none */
export function mentorNames(s: any): string {
  const names: string[] = (s?.mentors ?? []).map((m: any) => m.faculty?.profile?.name).filter(Boolean);
  return names.length ? names.join(", ") : s?.faculty?.profile?.name || "";
}

/** The mentors Faculty ids of a student row (list, else the single advisor) */
export function mentorIdsOf(s: any): string[] {
  const ids: string[] = (s?.mentors ?? []).map((m: any) => m.faculty?.id).filter(Boolean);
  return ids.length ? ids : s?.facultyId ? [s.facultyId] : [];
}
