/**
 * Registers hidden from Security (Admin / Security Supervisor switch them off for the guards).
 * One settings row (id "default") in register_settings. Plain SQL, so no regenerated Prisma
 * client is needed; without the table (SQL not run yet) nothing is hidden.
 * Read on every Security register request, so kept in memory for 30 seconds per server copy.
 */
import { prisma } from "@/lib/db/prisma";

const TTL_MS = 30_000;
let cache: { keys: string[]; at: number } | null = null;

export async function getSecurityHiddenRegisters(): Promise<string[]> {
  if (cache && Date.now() - cache.at < TTL_MS) return cache.keys;
  try {
    const rows = await prisma.$queryRaw<{ hidden_from_security: string[] | null }[]>`
      SELECT hidden_from_security FROM register_settings WHERE id = 'default' LIMIT 1`;
    const keys = (rows[0]?.hidden_from_security ?? []).filter((k) => typeof k === "string");
    cache = { keys, at: Date.now() };
    return keys;
  } catch {
    // Table not made yet: nothing hidden (checked again in a while)
    cache = { keys: [], at: Date.now() };
    return [];
  }
}

/** Saves the list. Returns false when the table does not exist yet (register_settings.sql not run). */
export async function saveSecurityHiddenRegisters(keys: string[]): Promise<boolean> {
  try {
    await prisma.$executeRaw`
      INSERT INTO register_settings (id, hidden_from_security, updated_at)
      VALUES ('default', ${keys}::text[], now())
      ON CONFLICT (id) DO UPDATE SET hidden_from_security = EXCLUDED.hidden_from_security, updated_at = now()`;
    cache = { keys, at: Date.now() };
    return true;
  } catch {
    return false;
  }
}
