import { requireRole } from "@/lib/auth/helpers";
import { getAdminGates } from "@/server/actions/admin";
import { getHalfDayTimings } from "@/lib/passes/half-day-config";
import { GatesClient } from "./client";

export default async function AdminGatesPage() {
  const user = await requireRole("ADMIN");
  const [gates, halfDay] = await Promise.all([getAdminGates(), getHalfDayTimings()]);
  return <GatesClient user={user} gates={gates} halfDay={halfDay} />;
}
