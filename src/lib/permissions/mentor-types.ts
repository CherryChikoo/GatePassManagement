/**
 * Shapes shared by the mentor-approval server code and screens (browser-safe:
 * types only). See src/lib/permissions/mentor.ts for the rules.
 */

/** One request in the mentor's Requests list (getMentorRequests) */
export type MentorRequestItem = {
  id: string;
  /** "EXIT" going out · "ENTRY" coming in · "HOSTEL" hosteller to the hostel */
  kind: "EXIT" | "ENTRY" | "HOSTEL";
  status: string;
  mentorStatus: string | null;
  purpose: string;
  destination: string | null;
  /** ISO: the day (exitDate) and the planned time (expectedExit = arrival time for ENTRY) */
  exitDate: string;
  expectedExit: string | null;
  expectedReturn: string | null;
  shortNotice: boolean;
  createdAt: string;
  mentorApprovedAt: string | null;
  parentsInformedAt: string | null;
  rejectionReason: string | null;
  rejectedAt: string | null;
  approvedAt: string | null;
  student: {
    name: string;
    roll: string;
    department: string | null;
    year: number | null;
    semester: number | null;
    section: string | null;
    studentType: string;
    phone: string | null;
    avatarUrl: string | null;
    /** Who the mentor calls to inform */
    parents: { label: string; name: string | null; phone: string }[];
  };
  /** The HOD who decides after the mentor */
  hodName: string | null;
};

export type MentorRequestsPage = { success: true; items: MentorRequestItem[]; total: number; page: number; pageSize: number; pending: number } | { error: string };

/** Extra fields every student pass in the HOD's list (preload allRequests) carries */
export type PassMentorFields = {
  mentorId: string | null;
  mentorStatus: string | null;
  mentorApprovedAt: string | Date | null;
  parentsInformedAt: string | Date | null;
  shortNotice: boolean;
  mentor: { profile: { name: string; active?: boolean; role?: string } } | null;
  /** Still with a mentor who cannot act (no mentor / login off): the HOD may decide */
  mentorUnavailable?: boolean;
};
