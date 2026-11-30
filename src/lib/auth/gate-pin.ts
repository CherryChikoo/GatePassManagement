import { randomBytes, scrypt as scryptCb, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { prisma } from "@/lib/db/prisma";

const scrypt = promisify(scryptCb) as (pw: string, salt: Buffer, len: number) => Promise<Buffer>;

/** Wrong PINs before a guard is locked, and for how long */
export const PIN_MAX_FAILS = 5;
export const PIN_LOCK_MINUTES = 15;
/** Wrong PINs on one tablet in a window before the tablet is paused */
export const DEVICE_MAX_FAILS = 20;
export const DEVICE_WINDOW_MINUTES = 15;

/** 4 digits, not all the same, not a straight run up or down (0000, 1111, 1234, 4321, 6789…) */
export function pinProblem(pin: unknown): string | null {
  if (typeof pin !== "string" || !/^\d{4}$/.test(pin)) return "The PIN must be 4 digits";
  const d = [...pin].map(Number);
  if (d.every((x) => x === d[0])) return "That PIN is too easy. Choose another";
  const step = d[1] - d[0];
  if ((step === 1 || step === -1) && d.every((x, i) => i === 0 || x - d[i - 1] === step)) return "That PIN is too easy. Choose another";
  return null;
}

/** "s1$<salt>$<hash>": salted scrypt, base64 */
export async function hashPin(pin: string): Promise<string> {
  const salt = randomBytes(16);
  const hash = await scrypt(pin, salt, 32);
  return `s1$${salt.toString("base64")}$${hash.toString("base64")}`;
}

/** Constant-time check */
export async function verifyPin(pin: string, stored: string): Promise<boolean> {
  const [v, s, h] = stored.split("$");
  if (v !== "s1" || !s || !h) return false;
  const expected = Buffer.from(h, "base64");
  const actual = await scrypt(pin, Buffer.from(s, "base64"), expected.length);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

/**
 * Takes one attempt for a guard BEFORE the PIN is checked, in one atomic statement: concurrent
 * guesses cannot slip past the limit. The 5th attempt locks the guard for 15 minutes. Returns the
 * attempts used so far, or null when the guard is locked (or has no PIN).
 */
export async function takePinAttempt(staffId: string): Promise<number | null> {
  const rows = await prisma.$queryRaw<{ c: number }[]>`
    UPDATE "security_pins" SET
      "failed_count" = CASE WHEN "locked_until" IS NOT NULL AND "locked_until" <= (now() AT TIME ZONE 'utc') THEN 1 ELSE "failed_count" + 1 END,
      "locked_until" = CASE WHEN (CASE WHEN "locked_until" IS NOT NULL AND "locked_until" <= (now() AT TIME ZONE 'utc') THEN 1 ELSE "failed_count" + 1 END) >= ${PIN_MAX_FAILS}::int
        THEN (now() AT TIME ZONE 'utc') + make_interval(mins => ${PIN_LOCK_MINUTES}::int) ELSE NULL END
    WHERE "staff_id" = ${staffId} AND ("locked_until" IS NULL OR "locked_until" <= (now() AT TIME ZONE 'utc'))
    RETURNING "failed_count" AS c`;
  return rows.length ? Number(rows[0].c) : null;
}

/** A correct PIN clears the counter */
export async function clearPinAttempts(staffId: string) {
  await prisma.securityPin.updateMany({ where: { staffId }, data: { failedCount: 0, lockedUntil: null } });
}

/** Minutes left on a guard's lock (0 = not locked) */
export async function pinLockMinutes(staffId: string): Promise<number> {
  const p = await prisma.securityPin.findUnique({ where: { staffId }, select: { lockedUntil: true } });
  const ms = p?.lockedUntil ? p.lockedUntil.getTime() - Date.now() : 0;
  return ms > 0 ? Math.max(1, Math.ceil(ms / 60_000)) : 0;
}

/** One wrong PIN on a tablet; the 20th inside the window pauses it. Returns the pause end, if any. */
export async function noteDeviceFailure(deviceId: string): Promise<Date | null> {
  const rows = await prisma.$queryRaw<{ p: Date | null }[]>`
    UPDATE "security_devices" SET
      "failed_count" = CASE WHEN "fail_window_start" IS NULL OR "fail_window_start" < (now() AT TIME ZONE 'utc') - make_interval(mins => ${DEVICE_WINDOW_MINUTES}::int) THEN 1 ELSE "failed_count" + 1 END,
      "fail_window_start" = CASE WHEN "fail_window_start" IS NULL OR "fail_window_start" < (now() AT TIME ZONE 'utc') - make_interval(mins => ${DEVICE_WINDOW_MINUTES}::int) THEN (now() AT TIME ZONE 'utc') ELSE "fail_window_start" END,
      "paused_until" = CASE WHEN (CASE WHEN "fail_window_start" IS NULL OR "fail_window_start" < (now() AT TIME ZONE 'utc') - make_interval(mins => ${DEVICE_WINDOW_MINUTES}::int) THEN 1 ELSE "failed_count" + 1 END) >= ${DEVICE_MAX_FAILS}::int
        THEN (now() AT TIME ZONE 'utc') + make_interval(mins => ${DEVICE_WINDOW_MINUTES}::int) ELSE "paused_until" END
    WHERE "id" = ${deviceId}
    RETURNING "paused_until" AS p`;
  const p = rows[0]?.p ?? null;
  return p && p.getTime() > Date.now() ? p : null;
}
