import { requireRole } from "@/lib/auth/helpers";
import { BulkMentors } from "@/components/users/bulk-mentors";

export default async function FacultyAdminMentorsPage() {
  await requireRole("FACULTY_ADMIN");
  return <BulkMentors admin={false} />;
}
