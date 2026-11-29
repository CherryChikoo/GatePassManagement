import { requireRole } from "@/lib/auth/helpers";
import { CooliePaymentsView } from "./client";

/** Civil Engineer / Estate Manager: the coolies of a day (Siros and College books), paid or not. The Civil Engineer marks them paid in the record. */
export default async function CooliePaymentsPage({ searchParams }: { searchParams: Promise<{ show?: string }> }) {
  const user = await requireRole("ESTATE_MANAGER", "CIVIL_ENGINEER", "CIVIL_SUPERVISOR");
  const { show } = await searchParams;
  return <CooliePaymentsView canPay={user.role === "CIVIL_ENGINEER" || user.role === "CIVIL_SUPERVISOR"} role={user.role} startUnverified={show === "unverified"} />;
}
