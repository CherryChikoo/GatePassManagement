import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { getAuthUser, getRoleDashboardPath } from "@/lib/auth/helpers";
import { MUST_CHANGE_HEADER } from "@/lib/supabase/middleware";
import { SetPasswordForm } from "./set-password-form";

export const dynamic = "force-dynamic";

/** Only for accounts that still have to choose their own password (flag set by the proxy) */
export default async function SetPasswordPage() {
  const user = await getAuthUser();
  if (!user) redirect("/login");
  if ((await headers()).get(MUST_CHANGE_HEADER) !== "1") redirect(getRoleDashboardPath(user.role));
  return <SetPasswordForm home={getRoleDashboardPath(user.role)} />;
}
