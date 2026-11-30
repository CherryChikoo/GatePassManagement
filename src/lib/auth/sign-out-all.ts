import { prisma } from "@/lib/db/prisma";

/**
 * "Sign out of all devices" (Admin). Two things happen together:
 *  1. the person's Supabase sessions and refresh tokens are deleted, so no device can renew;
 *  2. a "signed out at" marker (with the session to keep, if any) (whole seconds, database clock) is written to the login's
 *     app_metadata. getAuthUser refuses any access token issued at or before it, so tokens
 *     that are still valid stop working at once instead of after up to an hour.
 * A fresh sign-in issues a token after the marker, so the person simply signs in again.
 * Gate-tablet device cookies are not touched (they identify a tablet, not a person).
 */

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The last sign-out marker: epoch seconds, and the one session that was kept (null = all were signed out) */
export type SignOutMarker = { at: number; keep: string | null };

export async function readSignOutMarker(userId: string): Promise<SignOutMarker | null> {
  if (!UUID.test(userId)) return null;
  try {
    const rows = await prisma.$queryRaw<{ at: number | null; keep: string | null }[]>`
      select (raw_app_meta_data->>'signed_out_at')::bigint::float8 as at,
             raw_app_meta_data->>'signed_out_keep' as keep
      from auth.users where id = ${userId}::uuid`;
    const r = rows[0];
    if (!r || typeof r.at !== "number" || !Number.isFinite(r.at)) return null;
    return { at: r.at, keep: r.keep && UUID.test(r.keep) ? r.keep : null };
  } catch {
    return null;
  }
}

/** True when a token (issued at / of session) is cut off by the marker */
export function isCutOff(marker: SignOutMarker | null | undefined, issuedAt: number | null, sessionId: string | null): boolean {
  if (!marker) return false;
  if (marker.keep && sessionId === marker.keep) return false;
  return issuedAt === null || issuedAt <= marker.at;
}

/**
 * Marks the login as signed out and removes its sessions. Returns false if the login does not exist.
 * keepSessionId: the one session that stays signed in ("sign out of all other devices"); without it
 * every device is signed out.
 */
export async function signOutEverywhere(
  userId: string,
  by: { name: string; role: string },
  keepSessionId?: string | null
): Promise<boolean> {
  if (!UUID.test(userId)) return false;
  const keep = keepSessionId && UUID.test(keepSessionId) ? keepSessionId : null;
  const marked = await prisma.$executeRaw`
    update auth.users
    set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || jsonb_build_object(
      'signed_out_at', floor(extract(epoch from now()))::bigint,
      'signed_out_by', ${by.name}::text,
      'signed_out_by_role', ${by.role}::text,
      'signed_out_keep', ${keep}::text
    )
    where id = ${userId}::uuid`;
  if (!marked) return false;
  if (keep) {
    // Refresh tokens go with their session (cascade)
    await prisma.$executeRaw`delete from auth.sessions where user_id = ${userId}::uuid and id <> ${keep}::uuid`;
  } else {
    // Refresh tokens go with their session (cascade); older rows without a session are removed too
    await prisma.$executeRaw`delete from auth.sessions where user_id = ${userId}::uuid`;
    await prisma.$executeRaw`delete from auth.refresh_tokens where user_id = ${userId}`;
  }
  return true;
}

export type SignedOutInfo = { at: string; by: string } | null;

/** For the person's page: when and by whom (null if never) */
export async function readSignedOutInfo(userId: string): Promise<SignedOutInfo> {
  if (!UUID.test(userId)) return null;
  try {
    const rows = await prisma.$queryRaw<{ at: number | null; by: string | null }[]>`
      select (raw_app_meta_data->>'signed_out_at')::bigint::float8 as at,
             raw_app_meta_data->>'signed_out_by' as by
      from auth.users where id = ${userId}::uuid and raw_app_meta_data->>'signed_out_by_role' = 'Administrator'`;
    const r = rows[0];
    if (!r || typeof r.at !== "number") return null;
    return { at: new Date(r.at * 1000).toISOString(), by: r.by || "Admin" };
  } catch {
    return null;
  }
}
