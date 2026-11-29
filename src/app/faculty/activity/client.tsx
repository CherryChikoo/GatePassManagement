"use client";
import { StudentActivityScreen, type ActivityCounts, type ActivityTab } from "@/components/dashboard/student-activity";

/** Faculty Activity: the students' passes, by day (the faculty's own passes are in My Passes > Pass history) */
export function FacultyActivityClient({
  permissions = [],
  total = 0,
  counts,
  currentPage,
  pageSize = 25,
  selectedDate,
  search = "",
  tab = "ALL",
  allDates = false,
}: {
  permissions: any[];
  total: number;
  counts: ActivityCounts;
  currentPage: number;
  pageSize?: number;
  selectedDate: string;
  search?: string;
  tab?: ActivityTab;
  /** Every date instead of one day */
  allDates?: boolean;
}) {
  return (
    <StudentActivityScreen
      basePath="/faculty/activity"
      backHref="/faculty"
      title="Activity Log"
      permissions={permissions}
      total={total}
      counts={counts}
      currentPage={currentPage}
      pageSize={pageSize}
      selectedDate={selectedDate}
      allDates={allDates}
      allowAll
      search={search}
      tab={tab}
    />
  );
}
