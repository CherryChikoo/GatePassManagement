/**
 * Mentor approval for students (server only).
 *
 * 1st–3rd years (every year except the course's final one): every pass the HOD
 * approves — going out, coming in, and the hosteller's college-to-hostel pass —
 * goes first to ONE of the student's mentors (the student picks which). The
 * mentor marks "Parents informed" and approves (or rejects). Only then can the
 * HOD approve or reject. Final years go straight to the HOD. Warden outings
 * are not touched.
 *
 * Permission.mentorStatus:
 *   null        no mentor step (final year, warden pass, faculty pass, older passes)
 *   "WAITING"   with the mentor (HOD cannot decide yet)
 *   "APPROVED"  mentor approved, parents informed (HOD decides)
 *   "NO_MENTOR" needed but the student has no mentor assigned: goes straight to the HOD, tagged
 *
 * Coming in: asked at least MENTOR_NOTICE_MIN minutes before the arrival time is
 * on time; later (even immediate) requests still go through with shortNotice.
 */
import { prisma } from "@/lib/db/prisma";

export type MentorStatus = "WAITING" | "APPROVED" | "NO_MENTOR";
export const MENTOR_NOTICE_MIN = 60;

export type MentorOption = { id: string; name: string; designation: string | null; phone: string | null };

/** Final year of the course (unknown course / year → not final: the mentor step applies) */
export function isFinalYear(year: number | null | undefined, courseYears: number | null | undefined): boolean {
  return typeof year === "number" && typeof courseYears === "number" && courseYears > 0 && year >= courseYears;
}

/** Whether this student's HOD passes need a mentor first, and the mentors they can pick from */
export async function mentorStepFor(student: { id: string; course: string | null; year: number | null }): Promise<{ needed: boolean; mentors: MentorOption[] }> {
  const [course, rows] = await Promise.all([
    student.course ? prisma.course.findUnique({ where: { code: student.course }, select: { years: true } }) : Promise.resolve(null),
    prisma.studentMentor.findMany({
      where: { studentId: student.id, faculty: { profile: { active: true } } },
      orderBy: { createdAt: "asc" },
      select: { faculty: { select: { id: true, designation: true, profile: { select: { name: true, phone: true } } } } },
    }),
  ]);
  const needed = !isFinalYear(student.year, course?.years ?? null);
  const mentors = rows.map((r) => ({ id: r.faculty.id, name: r.faculty.profile.name, designation: r.faculty.designation, phone: r.faculty.profile.phone }));
  return { needed, mentors };
}

/**
 * Picks the mentor for a new request. `chosen` is the Faculty.id the student
 * picked (optional when they have only one). Returns the fields to store.
 */
export function pickMentor(
  step: { needed: boolean; mentors: MentorOption[] },
  chosen: string | null | undefined,
): { error: string } | { mentorId: string | null; mentorStatus: MentorStatus | null } {
  if (!step.needed) return { mentorId: null, mentorStatus: null };
  if (step.mentors.length === 0) return { mentorId: null, mentorStatus: "NO_MENTOR" };
  const id = chosen && step.mentors.some((m) => m.id === chosen) ? chosen : step.mentors.length === 1 ? step.mentors[0].id : null;
  if (!id) return { error: chosen ? "Choose one of your mentors" : "Choose your mentor" };
  return { mentorId: id, mentorStatus: "WAITING" };
}

/** Coming in asked less than an hour before the arrival time */
export function isShortNotice(arrival: Date, now = Date.now()): boolean {
  return arrival.getTime() - now < MENTOR_NOTICE_MIN * 60_000;
}

/** The HOD may decide only when no mentor step is open */
export function hodCanDecide(p: { mentorStatus: string | null }): boolean {
  return p.mentorStatus !== "WAITING";
}
