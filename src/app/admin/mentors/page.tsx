import { requireRole } from "@/lib/auth/helpers";
import { BulkMentors } from "@/components/users/bulk-mentors";

export default async function AdminMentorsPage() {
  await requireRole("ADMIN");
  return <BulkMentors admin />;
}
