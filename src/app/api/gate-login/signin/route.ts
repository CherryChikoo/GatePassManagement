import { NextResponse, after } from "next/server";
import { cookies } from "next/headers";
import { prisma } from "@/lib/db/prisma";
import { getGateDevice } from "@/lib/auth/gate-device";
import { AUTH_PROFILE_SELECT, getRoleDashboardPath, rememberProfile } from "@/lib/auth/helpers";
import { mintSessionFor } from "@/lib/auth/revive";
import {
  PIN_MAX_FAILS,
  clearPinAttempts,
  noteDeviceFailure,
  pinLockMinutes,
  takePinAttempt,
  verifyPin,
} from "@/lib/auth/gate-pin";
import { currentShift } from "@/lib/gate-shifts";
import { istDateToInstant } from "@/lib/time/ist";
import { LOGGED_OUT_COOKIE } from "@/lib/supabase/middleware";
import { logger } from "@/lib/logger";

/**
 * POST /api/gate-login/signin { staffId, pin } on an enrolled gate tablet.
 * Checks: genuine, not-revoked tablet token; the guard belongs to the tablet's gate, is active and
 * Security; the tablet is not paused; the guard is not locked. One attempt is taken in the
 * database before the PIN is compared (see gate-pin.ts), so parallel guesses cannot beat the
 * limit. A correct PIN makes the guard's OWN login (same technique as src/lib/auth/revive.ts).
 * Answers { redirectUrl } or { error, left?, lockedMinutes?, paused? } (generic wording).
 */
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "private, no-store" };
const WRONG = { error: "Wrong PIN" };
const reply = (body: object, status = 200) => NextResponse.json(body, { status, headers: NO_STORE });

export async function POST(req: Request) {
  let body: { staffId?: unknown; pin?: unknown } = {};
  try {
    body = await req.json();
  } catch {
    return reply(WRONG, 400);
  }
  const staffId = typeof body.staffId === "string" && /^[0-9a-f-]{36}$/i.test(body.staffId) ? body.staffId : null;
  const pin = typeof body.pin === "string" && /^\d{4}$/.test(body.pin) ? body.pin : null;
  if (!staffId || !pin) return reply(WRONG, 400);

  try {
    const device = await getGateDevice();
    if (!device) return reply({ error: "Not a gate tablet" }, 403);
    if (device.pausedUntil && device.pausedUntil.getTime() > Date.now()) {
      return reply({ error: "Tablet paused", paused: true, lockedMinutes: Math.max(1, Math.ceil((device.pausedUntil.getTime() - Date.now()) / 60_000)) }, 429);
    }

    const staff = await prisma.securityStaff.findFirst({
      where: { id: staffId, gateId: device.gateId, profile: { active: true, role: "SECURITY" } },
      select: {
        id: true,
        employeeId: true,
        pin: { select: { pinHash: true } },
        profile: { select: AUTH_PROFILE_SELECT },
      },
    });
    if (!staff) return reply(WRONG, 401);
    if (!staff.pin) return reply({ error: "No PIN set" }, 401);

    const used = await takePinAttempt(staff.id);
    if (used === null) return reply({ error: "Locked", lockedMinutes: (await pinLockMinutes(staff.id)) || 15 }, 429);

    if (!(await verifyPin(pin, staff.pin.pinHash))) {
      const pausedUntil = await noteDeviceFailure(device.id);
      if (used >= PIN_MAX_FAILS) return reply({ error: "Locked", lockedMinutes: await pinLockMinutes(staff.id) }, 429);
      if (pausedUntil) return reply({ error: "Tablet paused", paused: true, lockedMinutes: Math.max(1, Math.ceil((pausedUntil.getTime() - Date.now()) / 60_000)) }, 429);
      return reply({ ...WRONG, left: PIN_MAX_FAILS - used }, 401);
    }

    await clearPinAttempts(staff.id);
    if (!(await mintSessionFor(staff.profile.email))) {
      logger.warn("Gate sign-in could not make a login", { staffId: staff.id });
      return reply({ error: "Could not sign in. Check your connection and try again." }, 502);
    }
    try {
      (await cookies()).delete(LOGGED_OUT_COOKIE);
    } catch {}
    rememberProfile(staff.profile);
    logger.info("Guard signed in at a gate tablet", { userId: staff.profile.userId, device: device.id });

    // After the answer: tablet's last use, and this guard's Start for the shift if the plan has it
    const { shift, planDate } = currentShift();
    after(async () => {
      try {
        await prisma.securityDevice.update({ where: { id: device.id }, data: { lastUsedAt: new Date() } });
        const start = istDateToInstant(planDate);
        const duty = await prisma.registerEntry.findFirst({
          where: {
            register: "SECURITY_DUTY",
            kind: "ORIGINAL",
            entryDate: { gte: start, lt: new Date(start.getTime() + 86_400_000) },
            AND: [{ data: { path: ["staffId"], equals: staff.id } }, { data: { path: ["shift"], equals: shift } }],
          },
          select: { id: true, entryDate: true, _count: { select: { supplements: true } } },
        });
        if (!duty || duty._count.supplements > 0) return;
        await prisma.registerEntry.create({
          data: {
            register: "SECURITY_DUTY",
            kind: "COMPLETION",
            parentId: duty.id,
            entryDate: duty.entryDate,
            data: { action: "start" },
            searchText: "start",
            // One Start per duty: a repeat is refused by the database
            clientToken: `duty-start-${duty.id}`,
            recordedById: staff.profile.id,
            recordedByName: staff.profile.name,
            recordedByRole: "SECURITY",
            recordedByEmployeeId: staff.employeeId ?? null,
            recordedAtGate: device.gateName,
          },
        });
      } catch (err: any) {
        if (err?.code !== "P2002") logger.warn("Gate sign-in follow-up failed", { error: err?.message });
      }
    });

    return reply({ redirectUrl: getRoleDashboardPath("SECURITY") });
  } catch (err: any) {
    logger.error("Gate sign-in exception", err);
    return reply({ error: "Could not sign in. Check your connection and try again." }, 500);
  }
}
