import { requireRole } from "@/lib/auth/helpers";
import { PassesTabs } from "@/components/requests/passes-tabs";
import { SupervisorRequestsClient } from "./client";

export default async function SupervisorRequestsPage() {
  await requireRole("SECURITY_SUPERVISOR");
  return (
    <>
      <PassesTabs base="/supervisor" />
      <SupervisorRequestsClient />
    </>
  );
}
