import { redirect } from "next/navigation";
import { getAuthUser, getRoleDashboardPath } from "@/lib/auth/helpers";
import { getGateDevice } from "@/lib/auth/gate-device";
import { loadGateCards } from "@/lib/auth/gate-cards";
import { GateLogin, GateNotSetUp } from "./gate-login";

export const dynamic = "force-dynamic";

/**
 * Guard cards for a shared gate tablet. Only an enrolled tablet (signed cookie, not revoked) sees
 * the cards; any other browser sees "not set up" and a link to the normal sign-in.
 * The cards come with the page (no second request after it opens), so the names show at once.
 */
export default async function GateLoginPage() {
  const [user, device] = await Promise.all([getAuthUser(), getGateDevice()]);
  if (user) redirect(getRoleDashboardPath(user.role));
  if (!device) return <GateNotSetUp />;
  const initial = await loadGateCards(device).catch(() => null);
  return <GateLogin gate={device.gateName} initial={initial} />;
}
