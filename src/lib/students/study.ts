/** Study year of a student: "2nd Year" (Telugu through `t`). */

type Translate = (key: string, vars?: Record<string, string | number>) => string;

/** 1 → "1st", 2 → "2nd", 3 → "3rd", 4 → "4th" … */
export function ordinal(n: number): string {
  const tens = n % 100;
  if (tens >= 11 && tens <= 13) return `${n}th`;
  return `${n}${["th", "st", "nd", "rd"][n % 10] ?? "th"}`;
}

/** "2nd Year" (Telugu through `t`) */
export function yearLabel(year: number, t?: Translate): string {
  const english = `${ordinal(year)} Year`;
  if (!t) return english;
  const translated = t("Year {n}", { n: year });
  return translated === `Year ${year}` ? english : translated;
}

/**
 * A student's study year, written one way everywhere ("2nd Year"). Semesters are not shown or
 * changed anywhere in the portal (they need separate handling); the second argument is ignored.
 */
export function studyLabel(year: number | null | undefined, _sem?: number | null, t?: Translate): string {
  return year ? yearLabel(year, t) : "";
}

export type Step = { kind: "year"; year: number } | { kind: "graduate" };

/** One "Promote": the next year; the course's final year graduates */
export function nextStep(year: number, courseYears: number): Step {
  return year < courseYears ? { kind: "year", year: year + 1 } : { kind: "graduate" };
}
