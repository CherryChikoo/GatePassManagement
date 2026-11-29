import { requireRole } from "@/lib/auth/helpers";
import { EstateHome } from "./client";

/** Estate Manager / Civil Engineer home: the 7 books, each with how many entries wait to be verified. */
export default async function EstatePage() {
  const user = await requireRole("ESTATE_MANAGER", "CIVIL_ENGINEER", "CIVIL_SUPERVISOR");
  return <EstateHome name={user.name} role={user.role} />;
}
