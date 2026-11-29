/**
 * Read-only: how many rows each table holds, and the Admin logins.
 *   npx tsx scripts/db-snapshot.ts
 * With --backup=<folder>: also saves every table (and the login list, without
 * passwords) as JSON files in that folder (keep it OUTSIDE the project: it holds
 * personal data).
 */
import { PrismaClient } from "@prisma/client";
import { createClient } from "@supabase/supabase-js";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

try {
  (process as any).loadEnvFile?.(".env");
} catch {
  // variables may already be set
}

const prisma = new PrismaClient();
const backup = process.argv.find((a) => a.startsWith("--backup="))?.split("=").slice(1).join("=");

async function main() {
  const tables = await prisma.$queryRawUnsafe<{ table_name: string }[]>(
    `select table_name from information_schema.tables where table_schema = 'public' and table_type = 'BASE TABLE' order by table_name`
  );
  if (backup) mkdirSync(backup, { recursive: true });
  for (const { table_name } of tables) {
    const [{ n }] = await prisma.$queryRawUnsafe<{ n: bigint }[]>(`select count(*)::bigint as n from public."${table_name}"`);
    console.log(`${table_name.padEnd(28)} ${n}`);
    if (backup) {
      const rows = await prisma.$queryRawUnsafe<unknown[]>(`select * from public."${table_name}"`);
      writeFileSync(join(backup, `${table_name}.json`), JSON.stringify(rows, (_k, v) => (typeof v === "bigint" ? v.toString() : v)));
    }
  }
  const admins = await prisma.profile.findMany({ where: { role: "ADMIN" }, select: { id: true, name: true, email: true, userId: true, createdAt: true } });
  console.log("\nADMIN logins:", admins.map((a) => `${a.name} <${a.email}> created ${a.createdAt.toISOString().slice(0, 10)}`));

  const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { autoRefreshToken: false, persistSession: false } });
  const users: { id: string; email?: string; created_at: string; user_metadata: unknown }[] = [];
  for (let page = 1; ; page++) {
    const { data, error } = await sb.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw new Error(error.message);
    users.push(...data.users.map((u) => ({ id: u.id, email: u.email, created_at: u.created_at, user_metadata: u.user_metadata })));
    if (data.users.length < 1000) break;
  }
  console.log("Supabase logins:", users.length);
  if (backup) {
    writeFileSync(join(backup, "_auth_users.json"), JSON.stringify(users));
    console.log("Backup saved to", backup);
  }
}

main()
  .catch((e) => {
    console.error(e.message ?? e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
