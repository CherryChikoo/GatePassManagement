import { requireRole } from "@/lib/auth/helpers";
import { getAdminGates } from "@/server/actions/admin";
import { getHalfDayTimings } from "@/lib/passes/half-day-config";
import { getGateTabletInfo, listGateDevices } from "@/server/actions/gate-tablet";
import { GatesClient } from "./client";

export default async function AdminGatesPage() {
  const user = await requireRole("ADMIN");
  // Everything the page shows arrives with it (the tablet panel no longer pops in afterwards)
  const [gates, halfDay, tabletInfo, devices] = await Promise.all([
    getAdminGates(),
    getHalfDayTimings(),
    getGateTabletInfo(),
    listGateDevices().then((r: any) => (Array.isArray(r?.devices) ? r.devices : undefined)).catch(() => undefined),
  ]);
  return <GatesClient user={user} gates={gates} halfDay={halfDay} tabletInfo={tabletInfo} devices={devices} />;
}
