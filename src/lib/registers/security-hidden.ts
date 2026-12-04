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

const save = (keys: string[]) => prisma.$executeRaw`
  INSERT INTO register_settings (id, hidden_from_security, updated_at)
  VALUES ('default', ${keys}::text[], now())
  ON CONFLICT (id) DO UPDATE SET hidden_from_security = EXCLUDED.hidden_from_security, updated_at = now()`;

/**
 * Saves the list. The first save makes its small table if it is not there yet (the same as
 * prisma/migrations/register_settings.sql), so nobody has to run anything. False when it still fails.
 */
export async function saveSecurityHiddenRegisters(keys: string[]): Promise<boolean> {
  try {
    await save(keys);
  } catch {
    try {
      await prisma.$executeRawUnsafe(
        `CREATE TABLE IF NOT EXISTS "register_settings" ("id" TEXT NOT NULL DEFAULT 'default', "hidden_from_security" TEXT[] NOT NULL DEFAULT '{}', "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, CONSTRAINT "register_settings_pkey" PRIMARY KEY ("id"))`
      );
      await prisma.$executeRawUnsafe(`ALTER TABLE "register_settings" ENABLE ROW LEVEL SECURITY`);
      await save(keys);
    } catch (err) {
      console.error("[register_settings] could not save:", (err as Error)?.message);
      return false;
    }
  }
  cache = { keys, at: Date.now() };
  return true;
}
