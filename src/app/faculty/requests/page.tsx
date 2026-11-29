import { requireRole } from "@/lib/auth/helpers";
import { MentorRequestsClient } from "./client";

export default async function FacultyRequestsPage() {
  await requireRole("FACULTY");
  return <MentorRequestsClient />;
}
