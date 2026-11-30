import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth/helpers";
import { getUserFullHistory, getAllFaculty, getAllWardens, getAllGates } from "@/server/actions/admin";
import { readSignedOutInfo } from "@/lib/auth/sign-out-all";
import { prisma } from "@/lib/db/prisma";
import { UserDetailClient } from "./client";

export default async function UserDetailsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const currentUser = await requireRole("ADMIN", "FACULTY", "WARDEN");

  const [targetUser, faculty, wardens, gates] = await Promise.all([
    getUserFullHistory(id),
    getAllFaculty(),
    getAllWardens(),
    getAllGates(),
  ]);

  if (!targetUser) {
    notFound();
  }

  // Admin only: when this person was last signed out of all devices, and by whom
  let signedOut = null;
  if (currentUser.role === "ADMIN") {
    const p = await prisma.profile.findUnique({ where: { id }, select: { userId: true } });
    signedOut = p ? await readSignedOutInfo(p.userId) : null;
  }

  return (
    <UserDetailClient
      currentUser={currentUser}
      targetUser={targetUser}
      faculty={faculty}
      wardens={wardens}
      gates={gates}
      signedOut={signedOut}
    />
  );
}
