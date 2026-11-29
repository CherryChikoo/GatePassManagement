import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import type { AuthUser } from "@/lib/auth/helpers";
import { getDepartmentVariants } from "@/lib/constants";

/**
 * ONE rule for "this Dean approves faculty passes": the Dean's Faculty record has
 * maxApprovals > 0 (the Admin switches exactly one Dean on: 999, all others 0).
 * No separate column. A Dean without it can still VIEW faculty passes.
 */
export const DEAN_APPROVES_WHERE = { maxApprovals: { gt: 0 } } as const;
export const deanCanApprove = (faculty: { maxApprovals: number | null } | null | undefined): boolean =>
  !!faculty && (faculty.maxApprovals ?? 0) > 0;

/**
 * Builds the Prisma filter for PENDING permissions the given approver may act on.
 * Returns null when the user has no approver record.
 */
export async function getApprovableScope(user: AuthUser): Promise<{
  where: Prisma.PermissionWhereInput;
  facultyRecordId: string | null;
  wardenRecordId: string | null;
} | null> {
  // Approvers: HOD (department students + department faculty), Warden (own
  // hostellers), Dean (faculty / HOD passes). Faculty and the Director do not approve.
  switch (user.role) {
    case "WARDEN": {
      const warden = await prisma.warden.findUnique({ where: { profileId: user.profileId }, select: { id: true } });
      if (!warden) return null;
      return {
        where: { approverType: "WARDEN", approverId: warden.id },
        facultyRecordId: null,
        wardenRecordId: warden.id,
      };
    }
    case "FACULTY_ADMIN": {
      const hod = await prisma.faculty.findUnique({
        where: { profileId: user.profileId },
        select: { id: true, department: true },
      });
      if (!hod) return null;
      const variants = getDepartmentVariants(hod.department);
      return {
        where: {
          approverType: "FACULTY_ADMIN",
          // An HOD never approves their own pass
          AND: [{ OR: [{ facultyId: null }, { facultyId: { not: hod.id } }] }],
          OR: [
            { approverId: { in: [user.profileId, hod.id] } },
            ...(variants.length > 0
              ? [
                  { student: { department: { in: variants } } },
                  { faculty: { department: { in: variants } } },
                ]
              : []),
          ],
        },
        facultyRecordId: hod.id,
        wardenRecordId: null,
      };
    }
    case "DEAN": {
      const faculty = await prisma.faculty.findUnique({ where: { profileId: user.profileId }, select: { id: true, maxApprovals: true } });
      // A Dean who is not the approving Dean decides nothing (viewing is unaffected: see passes-feed historyScope)
      if (!faculty || !deanCanApprove(faculty)) return null;
      // The Dean acts on faculty / HOD passes routed to the Dean, and on passes
      // where the faculty member asked for BOTH HOD and Dean (never students,
      // never their own). Legacy passes routed to the Director are handled here too.
      return {
        where: {
          facultyId: { not: null },
          AND: [
            { facultyId: { not: faculty.id } },
            { OR: [{ approverType: { in: ["DEAN", "DIRECTOR"] } }, { approvalMode: "BOTH" }] },
          ],
        },
        facultyRecordId: faculty.id,
        wardenRecordId: null,
      };
    }
    default:
      return null;
  }
}
