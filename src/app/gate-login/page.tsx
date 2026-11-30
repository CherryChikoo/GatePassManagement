import { redirect } from "next/navigation";
import { getAuthUser, getRoleDashboardPath } from "@/lib/auth/helpers";
import { getGateDevice } from "@/lib/auth/gate-device";
import { GateLogin, GateNotSetUp } from "./gate-login";

export const dynamic = "force-dynamic";

/**
 * Guard cards for a shared gate tablet. Only an enrolled tablet (signed cookie, not revoked) sees
 * the cards; any other browser sees "not set up" and a link to the normal sign-in.
 */
export default async function GateLoginPage() {
  const user = await getAuthUser();
  if (user) redirect(getRoleDashboardPath(user.role));
  const device = await getGateDevice();
  if (!device) return <GateNotSetUp />;
  return <GateLogin gate={device.gateName} />;
}
