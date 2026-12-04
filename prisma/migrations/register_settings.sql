-- ─────────────────────────────────────────────────────────────────────────────
-- Registers hidden from Security (Admin / Security Supervisor → Registers →
-- Create & manage registers → "Security can see it").
-- One settings row (id 'default'). Without this table nothing is hidden.
-- Adds one new table; nothing existing is changed. Safe to run more than once.
-- Run in the Supabase SQL editor.
-- ─────────────────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS "register_settings" (
    "id" TEXT NOT NULL DEFAULT 'default',
    "hidden_from_security" TEXT[] NOT NULL DEFAULT '{}',
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "register_settings_pkey" PRIMARY KEY ("id")
);

-- Only the portal's server reads and writes it (not the public API)
ALTER TABLE "register_settings" ENABLE ROW LEVEL SECURITY;
