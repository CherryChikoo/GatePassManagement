-- Mentor approval for students (1st–3rd years: the chosen mentor marks "Parents
-- informed" and approves before the HOD can decide). Only ADDS a table and
-- columns; nothing existing changes, so the live site keeps working on the old
-- code. Safe to run more than once. Run BEFORE deploying the mentor flow.

-- A student's mentors (1, 2 or more)
CREATE TABLE IF NOT EXISTS "student_mentors" (
  "id" TEXT NOT NULL,
  "student_id" TEXT NOT NULL,
  "faculty_id" TEXT NOT NULL,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "student_mentors_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "student_mentors_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "students"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "student_mentors_faculty_id_fkey" FOREIGN KEY ("faculty_id") REFERENCES "faculty"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "student_mentors_student_id_faculty_id_key" ON "student_mentors" ("student_id", "faculty_id");
CREATE INDEX IF NOT EXISTS "student_mentors_faculty_id_idx" ON "student_mentors" ("faculty_id");
-- Same as every other table: no access through the public API (the portal's server only)
ALTER TABLE "student_mentors" ENABLE ROW LEVEL SECURITY;

-- Everyone's current single mentor becomes their first mentor
INSERT INTO "student_mentors" ("id", "student_id", "faculty_id")
SELECT gen_random_uuid()::text, s."id", s."faculty_id"
FROM "students" s
WHERE s."faculty_id" IS NOT NULL
ON CONFLICT ("student_id", "faculty_id") DO NOTHING;

-- The mentor step on a pass
ALTER TABLE "permissions" ADD COLUMN IF NOT EXISTS "mentor_id" TEXT;
ALTER TABLE "permissions" ADD COLUMN IF NOT EXISTS "mentor_status" TEXT;
ALTER TABLE "permissions" ADD COLUMN IF NOT EXISTS "mentor_approved_at" TIMESTAMP(3);
ALTER TABLE "permissions" ADD COLUMN IF NOT EXISTS "parents_informed_at" TIMESTAMP(3);
ALTER TABLE "permissions" ADD COLUMN IF NOT EXISTS "short_notice" BOOLEAN NOT NULL DEFAULT false;
DO $$ BEGIN
  ALTER TABLE "permissions" ADD CONSTRAINT "permissions_mentor_id_fkey" FOREIGN KEY ("mentor_id") REFERENCES "faculty"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
CREATE INDEX IF NOT EXISTS "permissions_mentor_id_status_idx" ON "permissions" ("mentor_id", "status");
