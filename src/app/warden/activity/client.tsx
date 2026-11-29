"use client";
import { StudentActivityScreen, type ActivityCounts, type ActivityTab } from "@/components/dashboard/student-activity";

/** Warden Activity: the hostellers' passes of a day */
export function WardenActivityClient({
  permissions = [],
  total = 0,
  counts,
  currentPage,
  selectedDate,
  tab = "ALL",
  q = "",
}: {
  permissions: any[];
  total: number;
  counts: ActivityCounts;
  currentPage: number;
  selectedDate: string;
  tab?: ActivityTab;
  q?: string;
}) {
  return (
    <StudentActivityScreen
      basePath="/warden/activity"
      backHref="/warden"
      title="Student Activity Log"
      permissions={permissions}
      total={total}
      counts={counts}
      currentPage={currentPage}
      pageSize={25}
      selectedDate={selectedDate}
      search={q}
      tab={tab}
    />
  );
}
