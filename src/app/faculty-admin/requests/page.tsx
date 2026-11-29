import { requireRole } from "@/lib/auth/helpers";
import { PassesTabs } from "@/components/requests/passes-tabs";
import { FacultyAdminRequestsClient } from "./client";

export default async function FacultyAdminRequestsPage() {
  await requireRole("FACULTY_ADMIN");
  return (
    <>
      <PassesTabs base="/faculty-admin" />
      <FacultyAdminRequestsClient />
    </>
  );
}
