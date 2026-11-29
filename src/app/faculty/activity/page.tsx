import { redirect } from "next/navigation";
import { PassesTabs } from "@/components/requests/passes-tabs";
import { requireRole } from "@/lib/auth/helpers";
import { prisma } from "@/lib/db/prisma";
import { istDayRangeFromParam, parsePageParam } from "@/lib/time/ist";
import { FacultyActivityClient } from "./client";
import { getStaffScope, studentWhereForScope } from "@/lib/auth/scope";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function FacultyActivityPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; date?: string; q?: string; tab?: string; view?: string }>;
}) {
  const resolvedParams = await searchParams;
  // Activity is for the students' passes; an old link to "my passes" goes to Pass history
  if (resolvedParams.view === "mine") redirect("/faculty/apply?tab=history");
  const page = parsePageParam(resolvedParams.page);
  const pageSize = 25;
  // Search and the Entries / Exits tab are applied on the server, so they cover every page
  const q = typeof resolvedParams.q === "string" ? resolvedParams.q.trim().slice(0, 100) : "";
  const tab = resolvedParams.tab === "ENTRIES" || resolvedParams.tab === "EXITS" ? resolvedParams.tab : "ALL";

  // IST calendar day; invalid ?date falls back to today
  const { start: startDate, end: dayEnd, dateStr } = istDayRangeFromParam(resolvedParams.date);
  const endDate = new Date(dayEnd.getTime() - 1);

  const user = await requireRole("FACULTY");

  const faculty = await prisma.faculty.findUnique({
    where: { profileId: user.profileId },
    select: { id: true },
  });

  if (!faculty) {
    return <p className="mx-auto max-w-5xl py-12 text-center text-sm text-zinc-500">Faculty not found</p>;
  }

  // ?date=all: every date (newest first); otherwise the chosen IST day
  const allDates = resolvedParams.date === "all";
  const dateCondition = allDates
    ? {}
    : {
        OR: [
          { createdAt: { gte: startDate, lte: endDate } },
          { exitDate: { gte: startDate, lte: endDate } },
        ],
      };

  // Same rule as "My Students": only the students assigned to this faculty member
  const scopeWhere = studentWhereForScope(await getStaffScope(user)) ?? { facultyId: faculty.id };
  // Day and search first: the tab counts follow them
  const baseWhere = {
    AND: [
      { student: scopeWhere },
      dateCondition,
      ...(q
        ? [{
            student: {
              OR: [
                { studentRoll: { contains: q, mode: "insensitive" as const } },
                { profile: { name: { contains: q, mode: "insensitive" as const } } },
              ],
            },
          }]
        : []),
    ],
  };
  const studentsWhere = tab === "ALL" ? baseWhere : { AND: [baseWhere, { type: tab === "ENTRIES" ? ("ENTRY" as const) : ("EXIT" as const) }] };

  const [permissions, byType] = await Promise.all([
    prisma.permission.findMany({
      where: studentsWhere,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      select: {
        id: true, purpose: true, destination: true, exitDate: true, expectedExit: true, expectedReturn: true, status: true, createdAt: true, type: true,
        student: { select: { studentRoll: true, profile: { select: { name: true } } } },
        movements: {
          select: { type: true, createdAt: true, notes: true, gate: { select: { name: true } } },
          orderBy: { createdAt: 'desc' }
        }
      },
    }),
    prisma.permission.groupBy({ by: ["type"], where: baseWhere, _count: { _all: true } }),
  ]);
  const entries = byType.find((g) => g.type === "ENTRY")?._count._all ?? 0;
  const exits = byType.find((g) => g.type === "EXIT")?._count._all ?? 0;
  const counts = { ALL: entries + exits, ENTRIES: entries, EXITS: exits };

  return (

    <>

      <PassesTabs base="/faculty" />
    <FacultyActivityClient
      permissions={permissions}
      total={counts[tab]}
      counts={counts}
      currentPage={page}
      pageSize={pageSize}
      selectedDate={dateStr}
      allDates={allDates}
      search={q}
      tab={tab}
    />

    </>

  );
}
