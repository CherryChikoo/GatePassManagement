import { requireRole } from "@/lib/auth/helpers";
import { FacultyApplyClient } from "./client";

export default async function FacultyApplyPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  await requireRole("FACULTY");
  const { tab } = await searchParams;
  return <FacultyApplyClient initialTab={tab === "history" ? "HISTORY" : "APPLY"} />;
}
