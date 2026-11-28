import { requireRole } from "@/lib/auth/helpers";
import { BillsView } from "./client";

/** Civil Engineer / Estate Manager: the stock bills by where they stand (no bill, attached, paid). */
export default async function BillsPage() {
  const user = await requireRole("ESTATE_MANAGER", "CIVIL_ENGINEER");
  return <BillsView role={user.role} />;
}
