import { requireRole } from "@/lib/auth/helpers";
import { PassesTabs } from "@/components/requests/passes-tabs";
import { WardenRequestsClient } from "./client";

export default async function WardenRequestsPage() {
  const user = await requireRole("WARDEN");
  return (
    <>
      <PassesTabs base="/warden" />
      <WardenRequestsClient user={user} />
    </>
  );
}
