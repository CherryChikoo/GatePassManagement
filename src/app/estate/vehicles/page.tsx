import { requireRole } from "@/lib/auth/helpers";
import { VehiclesView } from "./client";

/** Civil Engineer / Estate Manager: the work vehicles now working (hourly timer) and the finished ones. */
export default async function VehiclesPage() {
  const user = await requireRole("ESTATE_MANAGER", "CIVIL_ENGINEER", "CIVIL_SUPERVISOR");
  return <VehiclesView canPay={user.role === "CIVIL_ENGINEER" || user.role === "CIVIL_SUPERVISOR"} />;
}
