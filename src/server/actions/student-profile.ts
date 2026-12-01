"use server";
import { notifyOwnDetailsChanged } from "@/lib/notifications/account-events";

import { requireRole } from "@/lib/auth/helpers";
import { prisma } from "@/lib/db/prisma";
import { revalidatePath } from "next/cache";
import { indianMobile, PHONE_KEYS, SELF_PARENT_KEYS, selfParentProblem, type SelfParent } from "@/lib/students/parent-self";

const MAX: Record<(typeof SELF_PARENT_KEYS)[number], number> = {
  fatherName: 100,
  fatherPhone: 20,
  motherName: 100,
  motherPhone: 20,
  guardianName: 100,
  guardianRelation: 50,
  guardianPhone: 20,
  homeAddress: 300,
};

/**
 * A student fills in their own parents' / guardian details. A mobile number
 * that is already saved can never be changed here (the HOD or Admin does it):
 * the stored value always wins over what the browser sends.
 */
export async function updateMyParentDetails(
  input: Partial<Record<string, unknown>> & { guardianOn?: unknown }
): Promise<{ success: true } | { error: string }> {
  const user = await requireRole("STUDENT");

  const student = await prisma.student.findUnique({
    where: { profileId: user.profileId },
    select: {
      id: true,
      fatherName: true, fatherPhone: true, motherName: true, motherPhone: true,
      guardianName: true, guardianRelation: true, guardianPhone: true, homeAddress: true,
      profile: { select: { phone: true } },
    },
  });
  if (!student) return { error: "Student record not found" };

  const v = {} as SelfParent;
  for (const k of SELF_PARENT_KEYS) {
    const raw = input[k];
    v[k] = typeof raw === "string" ? raw.trim().replace(/\s+/g, " ") : "";
    if (v[k].length > MAX[k]) return { error: "One of the entries is too long" };
  }

  // Saved numbers are locked: keep them whatever was sent
  const saved: Partial<Record<(typeof SELF_PARENT_KEYS)[number], string | null>> = {};
  for (const k of PHONE_KEYS) {
    const stored = (student[k] ?? "").trim();
    if (stored) {
      saved[k] = stored;
      v[k] = stored;
    }
  }
  const guardianOn = input.guardianOn === true || !!saved.guardianPhone;

  const problem = selfParentProblem(v, guardianOn, student.profile.phone, saved);
  if (problem) return { error: problem };

  const phone = (k: (typeof PHONE_KEYS)[number]) => (saved[k] ? saved[k]! : v[k] ? indianMobile(v[k]) : null);
  await prisma.student.update({
    where: { id: student.id },
    data: {
      fatherName: v.fatherName || null,
      fatherPhone: phone("fatherPhone"),
      motherName: v.motherName || null,
      motherPhone: phone("motherPhone"),
      guardianName: guardianOn ? v.guardianName || null : null,
      guardianRelation: guardianOn ? v.guardianRelation || null : null,
      guardianPhone: guardianOn ? phone("guardianPhone") : null,
      homeAddress: v.homeAddress || null,
    },
  });

  revalidatePath("/settings");
  revalidatePath("/student");
  // Their mentors and HOD hear that the parent / guardian details changed
  notifyOwnDetailsChanged({ person: { id: user.profileId, name: user.name, role: "STUDENT" }, fields: ["parent / guardian details"] });
  return { success: true };
}
