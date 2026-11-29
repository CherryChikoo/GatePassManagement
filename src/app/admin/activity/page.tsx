import { requireRole } from "@/lib/auth/helpers";
import { istDateString } from "@/lib/time/ist";
import { AdminActivityShell } from "./shell";

/** Passes (view only) and the gate log load in the browser, so this page opens at once. */
export default async function AdminActivityPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string; date?: string }>;
}) {
  const user = await requireRole("ADMIN");
  const { view, date } = await searchParams;
  return <AdminActivityShell user={user} today={istDateString()} initialView={view} initialDate={date} />;
}
