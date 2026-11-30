-- ─────────────────────────────────────────────────────────────────────────────
-- Gate tablet sign-in for Security guards (guard card + 4-digit PIN).
--
-- Adds two new tables; nothing existing is changed (the PIN lives in its own table,
-- so no existing query ever reads it). Safe to run more than once.
-- Run in the Supabase SQL editor BEFORE using /gate-login.
-- ─────────────────────────────────────────────────────────────────────────────

-- A guard's PIN: only a salted scrypt hash, plus the wrong-PIN counter and lock
CREATE TABLE IF NOT EXISTS "security_pins" (
    "staff_id" TEXT NOT NULL,
    "pin_hash" TEXT NOT NULL,
    "failed_count" INTEGER NOT NULL DEFAULT 0,
    "locked_until" TIMESTAMP(3),
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "security_pins_pkey" PRIMARY KEY ("staff_id")
);

-- Enrolled gate tablets
CREATE TABLE IF NOT EXISTS "security_devices" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "gate_id" TEXT NOT NULL,
    "created_by_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "last_used_at" TIMESTAMP(3),
    "revoked_at" TIMESTAMP(3),
    "failed_count" INTEGER NOT NULL DEFAULT 0,
    "fail_window_start" TIMESTAMP(3),
    "paused_until" TIMESTAMP(3),
    CONSTRAINT "security_devices_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "security_devices_gate_id_idx" ON "security_devices"("gate_id");

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'security_pins_staff_id_fkey') THEN
    ALTER TABLE "security_pins"
      ADD CONSTRAINT "security_pins_staff_id_fkey" FOREIGN KEY ("staff_id")
      REFERENCES "security_staff"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'security_devices_gate_id_fkey') THEN
    ALTER TABLE "security_devices"
      ADD CONSTRAINT "security_devices_gate_id_fkey" FOREIGN KEY ("gate_id")
      REFERENCES "gates"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

-- Same protection as every other table (see enable_rls.sql): the app reads and
-- writes through the server only; nobody can reach these through the public API.
ALTER TABLE "security_pins" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "security_devices" ENABLE ROW LEVEL SECURITY;
