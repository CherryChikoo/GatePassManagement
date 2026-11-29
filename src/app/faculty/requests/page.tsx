import { requireRole } from "@/lib/auth/helpers";
import { PassesTabs } from "@/components/requests/passes-tabs";
import { MentorRequestsClient } from "./client";

export default async function FacultyRequestsPage() {
  await requireRole("FACULTY");
  return (
    <>
      <PassesTabs base="/faculty" />
      <MentorRequestsClient />
    </>
  );
}
