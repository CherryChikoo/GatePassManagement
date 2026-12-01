import { prisma } from "@/lib/db/prisma";

/**
 * Who disabled an account, when and why. Kept in the login's app_metadata (auth.users), the same
 * place as the "signed out" marker, so no table or SQL change is needed. Written when an account
 * is disabled, removed when it is enabled again.
 */

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type DisabledInfo = { reason: string; by: string; at: string } | null;

export async function writeDisabledInfo(userId: string, by: { name: string; role: string }, reason: string): Promise<void> {
  if (!UUID.test(userId)) return;
  await prisma.$executeRaw`
    update auth.users
    set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || jsonb_build_object(
      'disabled_reason', ${reason}::text,
      'disabled_by', ${by.name}::text,
      'disabled_by_role', ${by.role}::text,
      'disabled_at', floor(extract(epoch from now()))::bigint
    )
    where id = ${userId}::uuid`;
}

export async function clearDisabledInfo(userId: string): Promise<void> {
  if (!UUID.test(userId)) return;
  await prisma.$executeRaw`
    update auth.users
    set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb)
      - 'disabled_reason' - 'disabled_by' - 'disabled_by_role' - 'disabled_at'
    where id = ${userId}::uuid`;
}

export async function readDisabledInfo(userId: string): Promise<DisabledInfo> {
  if (!UUID.test(userId)) return null;
  try {
    const rows = await prisma.$queryRaw<{ reason: string | null; by: string | null; at: number | null }[]>`
      select raw_app_meta_data->>'disabled_reason' as reason,
             raw_app_meta_data->>'disabled_by' as by,
             (raw_app_meta_data->>'disabled_at')::bigint::float8 as at
      from auth.users where id = ${userId}::uuid`;
    const r = rows[0];
    if (!r || !r.reason) return null;
    return {
      reason: r.reason,
      by: r.by || "Admin",
      at: typeof r.at === "number" && Number.isFinite(r.at) ? new Date(r.at * 1000).toISOString() : "",
    };
  } catch {
    return null;
  }
}
