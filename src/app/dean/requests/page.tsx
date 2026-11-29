import { requireRole } from "@/lib/auth/helpers";
import { PassesTabs } from "@/components/requests/passes-tabs";
import { DeanRequestsClient } from "./client";

export default async function DeanRequestsPage() {
  const user = await requireRole("DEAN");
  return (
    <>
      <PassesTabs base="/dean" requestsLabel="Faculty passes" />
      <DeanRequestsClient />
    </>
  );
}
