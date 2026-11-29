import { requireRole } from "@/lib/auth/helpers";
import { EstateRegistersView } from "../client";

/** The estate books as one list (the Civil Supervisor's "Registers" tab) */
export default async function EstateRegistersPage() {
  await requireRole("ESTATE_MANAGER", "CIVIL_ENGINEER", "CIVIL_SUPERVISOR");
  return <EstateRegistersView />;
}
