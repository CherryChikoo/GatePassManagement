import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { getAuthUser, getRoleDashboardPath } from "@/lib/auth/helpers";
import { GATE_DEVICE_COOKIE, deviceIdFromToken } from "@/lib/auth/gate-device";
import { LoginForm } from "./login-form";

export const dynamic = "force-dynamic";

/**
 * One signed-in user per browser: if a session already exists, go to that
 * user's dashboard instead of allowing a second login in another tab.
 * (Sign out first to switch accounts.)
 *
 * A gate tablet (set up by Admin / Head Security) opens the guard cards instead;
 * "Sign in with email" there comes back here with ?email=1.
 */
export default async function LoginPage({ searchParams }: { searchParams: Promise<{ email?: string }> }) {
  const user = await getAuthUser();
  if (user) {
    redirect(getRoleDashboardPath(user.role));
  }
  if ((await searchParams).email !== "1" && (await deviceIdFromToken((await cookies()).get(GATE_DEVICE_COOKIE)?.value))) {
    redirect("/gate-login");
  }
  return <LoginForm />;
}
