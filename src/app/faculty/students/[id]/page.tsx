import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth/helpers";
import { getUserFullHistory } from "@/server/actions/admin";
import { UserDetailClient } from "@/app/admin/users/[id]/client";

export default async function FacultyStudentDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const currentUser = await requireRole("FACULTY", "ADMIN");

  const targetUser = await getUserFullHistory(id);

  if (!targetUser) {
    notFound();
  }

  return (
    <UserDetailClient
      currentUser={currentUser}
      targetUser={targetUser}
    />
  );
}
