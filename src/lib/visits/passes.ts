/**
 * Meetings for visitors / admission people (server only).
 *
 * Security records someone coming to meet a faculty / staff member (the
 * "host"). When the meeting is over the host presses "Meeting completed" on
 * "My visitors" (status MET, metAt); Security sees it and marks the exit. If
 * the host has not pressed it, Security is warned first and can still mark the
 * exit; that exit is saved as "without the host's confirmation".
 *
 * Used by the Visitors Book (outsiders.ts) and registers with a "Meeting"
 * picker, e.g. the Admission Book (registers.ts).
 */
import type { Prisma, PrismaClient } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import type { AuthUser } from "@/lib/auth/helpers";
import { notifyTopic } from "@/lib/realtime/notify";
import { personalTopic } from "@/lib/realtime/topics";

type Db = PrismaClient | Prisma.TransactionClient;

/** Who can be picked as the person being met */
export const HOST_ROLES = ["FACULTY", "FACULTY_ADMIN", "DEAN", "DIRECTOR", "WARDEN", "ADMIN", "SECURITY_SUPERVISOR"] as const;

/** The picked host, if it is an active staff account that can be met. */
export async function resolveHost(profileId: unknown, db: Db = prisma) {
  if (typeof profileId !== "string" || !/^[0-9a-f-]{36}$/i.test(profileId)) return null;
  const p = await db.profile.findUnique({ where: { id: profileId }, select: { id: true, name: true, role: true, active: true } });
  if (!p || !p.active || !(HOST_ROLES as readonly string[]).includes(p.role)) return null;
  return { id: p.id, name: p.name };
}

/** exit_method values saved on the pass (older rows may still say CODE / OVERRIDE) */
export const EXIT_CONFIRMED = "HOST_CONFIRMED";
export const EXIT_UNCONFIRMED = "NO_CONFIRMATION";

/** The pass column `code` is required by the table; meetings no longer use it. */
export const NO_CODE = "";

type OpenPass = { id: string; status: string; hostName: string };

export type VisitExitResult =
  | { ok: true; passId: string | null; confirmed: boolean }
  | { ok: false; error: string; needsConfirm: true; hostName: string };

/**
 * May this visitor leave now? No meeting, or the host marked it completed -> yes.
 * Otherwise only after Security chose "Mark exit anyway" (`withoutHost`).
 */
export function checkVisitExit(pass: OpenPass | null, withoutHost: unknown): VisitExitResult {
  if (!pass || pass.status === "EXITED") return { ok: true, passId: null, confirmed: true };
  if (pass.status === "MET") return { ok: true, passId: pass.id, confirmed: true };
  if (withoutHost === true) return { ok: true, passId: pass.id, confirmed: false };
  return { ok: false, error: "The host has not marked the meeting completed.", needsConfirm: true, hostName: pass.hostName };
}

/** Marks the meeting as over for good (the visitor has left). */
export async function closeVisitPass(db: Db, check: Extract<VisitExitResult, { ok: true }>, user: AuthUser) {
  if (!check.passId) return;
  await db.visitPass.update({
    where: { id: check.passId },
    data: {
      status: "EXITED",
      exitedAt: new Date(),
      exitMethod: check.confirmed ? EXIT_CONFIRMED : EXIT_UNCONFIRMED,
      exitedByName: user.name,
    },
  });
}

/** Tells the host's open "My visitors" page that something changed (live). */
export async function notifyHost(hostProfileId: string | null | undefined) {
  if (!hostProfileId) return;
  try {
    const p = await prisma.profile.findUnique({ where: { id: hostProfileId }, select: { userId: true } });
    if (p?.userId) notifyTopic(personalTopic(p.userId), "visits");
  } catch {
    // live update only: the page still refreshes when opened
  }
}
