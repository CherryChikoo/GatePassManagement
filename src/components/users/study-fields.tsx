"use client";

import { useEffect, useState } from "react";
import { getCourseOptions } from "@/server/actions/promotion";
import { yearLabel } from "@/lib/students/study";
import { ThemedSelect } from "@/components/ui/themed-select";

const box =
  "h-11 w-full rounded-xl border border-zinc-800 bg-zinc-950/60 px-3 text-sm text-zinc-100 focus:outline-none focus:ring-2 focus:ring-orange-500/40";

let cached: { code: string; name: string; years: number }[] | null = null;

/**
 * Course and year of a student (form names: course, year). Year stops at the
 * course's length. Semesters are not used in the portal.
 */
export function StudyFields({
  course: initialCourse,
  year: initialYear,
  courseLocked = false,
}: {
  course?: string | null;
  year?: number | null;
  /** Course shows read-only (not sent with the form); only the year can change */
  courseLocked?: boolean;
}) {
  const [courses, setCourses] = useState(cached ?? []);
  const [course, setCourse] = useState(initialCourse ?? "");
  const [year, setYear] = useState<number | "">(initialYear ?? "");

  useEffect(() => {
    if (cached) return;
    getCourseOptions()
      .then((c) => {
        cached = c;
        setCourses(c);
      })
      .catch(() => {});
  }, []);

  const maxYears = courses.find((c) => c.code === course)?.years ?? 6;

  return (
    <>
      {courseLocked ? (
        <label className="block space-y-1.5">
          <span className="text-sm font-medium text-zinc-300">Course</span>
          <input
            type="text"
            value={courses.find((c) => c.code === course)?.name ?? course}
            disabled
            readOnly
            className={`${box} disabled:cursor-not-allowed disabled:opacity-70`}
          />
        </label>
      ) : (
      <label className="block space-y-1.5">
        <span className="text-sm font-medium text-zinc-300">Course</span>
        <ThemedSelect
          name="course"
          value={course}
          onChange={(e) => {
            setCourse(e.target.value);
            const yrs = courses.find((c) => c.code === e.target.value)?.years ?? 6;
            if (year && year > yrs) setYear("");
          }}
          className={box}
        >
          <option value="">Choose…</option>
          {courses.map((c) => (
            <option key={c.code} value={c.code}>
              {c.name}
            </option>
          ))}
          {course && !courses.some((c) => c.code === course) && <option value={course}>{course}</option>}
        </ThemedSelect>
      </label>
      )}
      <label className="block space-y-1.5">
        <span className="text-sm font-medium text-zinc-300">Year</span>
        <ThemedSelect
          name="year"
          value={year}
          onChange={(e) => {
            setYear(e.target.value ? Number(e.target.value) : "");
          }}
          className={box}
        >
          <option value="">Choose…</option>
          {Array.from({ length: maxYears }, (_, i) => i + 1).map((y) => (
            <option key={y} value={y}>
              {yearLabel(y)}
            </option>
          ))}
        </ThemedSelect>
      </label>
    </>
  );
}
