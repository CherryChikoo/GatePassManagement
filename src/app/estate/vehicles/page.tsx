import { requireRole } from "@/lib/auth/helpers";
import { VehiclesView } from "./client";
import { SupervisorVehiclesView } from "./supervisor";

/** Civil Engineer / Estate Manager / Civil Supervisor: the work vehicles now working (hourly timer) and the finished ones. */
export default async function VehiclesPage() {
  const user = await requireRole("ESTATE_MANAGER", "CIVIL_ENGINEER", "CIVIL_SUPERVISOR");
  // Civil Supervisor: the simple, big-button screen (same records and rules)
  if (user.role === "CIVIL_SUPERVISOR") return <SupervisorVehiclesView />;
  return <VehiclesView canPay={user.role === "CIVIL_ENGINEER"} />;
}
