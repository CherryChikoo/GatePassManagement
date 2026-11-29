import { requireRole } from "@/lib/auth/helpers";
import { PassesTabs } from "@/components/requests/passes-tabs";
import { HodActivityClient } from "./client";

/** The day's department activity loads in the browser (HodActivityClient), so this page opens at once. */
export default async function FacultyAdminActivityPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; date?: string }>;
}) {
  const { date } = await searchParams;
  const user = await requireRole("FACULTY_ADMIN");
  return (
    <>
      <PassesTabs base="/faculty-admin" />
      <HodActivityClient user={user} initialDate={date} />
    </>
  );
}
