-- ─────────────────────────────────────────────────────────────────────────────
-- Faculty Half-Day CL session timings (Admin → Notifications → Half-Day CL).
-- One settings row (id 'default'). Without it the portal uses the defaults:
-- Morning 9:00 AM – 12:30 PM, Afternoon 12:30 PM – 4:50 PM.
-- Adds one new table; nothing existing is changed. Safe to run more than once.
-- Run in the Supabase SQL editor.
-- ─────────────────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS "faculty_pass_config" (
    "id" TEXT NOT NULL DEFAULT 'default',
    "morning_start" TEXT NOT NULL DEFAULT '09:00',
    "morning_end" TEXT NOT NULL DEFAULT '12:30',
    "afternoon_start" TEXT NOT NULL DEFAULT '12:30',
    "afternoon_end" TEXT NOT NULL DEFAULT '16:50',
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "faculty_pass_config_pkey" PRIMARY KEY ("id")
);
