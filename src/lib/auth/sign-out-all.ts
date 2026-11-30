import { prisma } from "@/lib/db/prisma";

/**
 * "Sign out of all devices" (Admin). Two things happen together:
 *  1. the person's Supabase sessions and refresh tokens are deleted, so no device can renew;
 *  2. a "signed out at" marker (whole seconds, database clock) is written to the login's
 *     app_metadata. getAuthUser refuses any access token issued at or before it, so tokens
 *     that are still valid stop working at once instead of after up to an hour.
 * A fresh sign-in issues a token after the marker, so the person simply signs in again.
 * Gate-tablet device cookies are not touched (they identify a tablet, not a person).
 */

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Epoch seconds of the last "sign out of all devices" for this login, or null */
export async function readSignedOutAt(userId: string): Promise<number | null> {
  if (!UUID.test(userId)) return null;
  try {
    const rows = await prisma.$queryRaw<{ at: number | null }[]>`
      select (raw_app_meta_data->>'signed_out_at')::bigint::float8 as at
      from auth.users where id = ${userId}::uuid`;
    const at = rows[0]?.at;
    return typeof at === "number" && Number.isFinite(at) ? at : null;
  } catch {
    return null;
  }
}

/** Marks the login as signed out everywhere and removes its sessions. Returns false if the login does not exist */
export async function signOutEverywhere(userId: string, by: { name: string; role: string }): Promise<boolean> {
  if (!UUID.test(userId)) return false;
  const marked = await prisma.$executeRaw`
    update auth.users
    set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || jsonb_build_object(
      'signed_out_at', floor(extract(epoch from now()))::bigint,
      'signed_out_by', ${by.name}::text,
      'signed_out_by_role', ${by.role}::text
    )
    where id = ${userId}::uuid`;
  if (!marked) return false;
  // Refresh tokens go with their session (cascade); older rows without a session are removed too
  await prisma.$executeRaw`delete from auth.sessions where user_id = ${userId}::uuid`;
  await prisma.$executeRaw`delete from auth.refresh_tokens where user_id = ${userId}`;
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
      from auth.users where id = ${userId}::uuid`;
    const r = rows[0];
    if (!r || typeof r.at !== "number") return null;
    return { at: new Date(r.at * 1000).toISOString(), by: r.by || "Admin" };
  } catch {
    return null;
  }
}
