import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getAuthUser, getRoleDashboardPath } from "@/lib/auth/helpers";
import { passwordProblem } from "@/lib/auth/set-password";

/**
 * POST /api/auth/set-password { password } → { redirectUrl } or { error }.
 * Runs on the user's own session (never the service role). Only for accounts still
 * flagged user_metadata.must_change_password; clears the flag, then renews the
 * session so the new token (and cookies) no longer carry it.
 */
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "private, no-store" };

export async function POST(req: Request) {
  let password = "";
  try {
    const body = (await req.json()) as { password?: unknown };
    password = typeof body.password === "string" ? body.password : "";
  } catch {
    return NextResponse.json({ error: "Could not change the password. Please try again." }, { status: 400, headers: NO_STORE });
  }
  const problem = passwordProblem(password);
  if (problem) return NextResponse.json({ error: problem }, { status: 400, headers: NO_STORE });

  const supabase = await createServerSupabaseClient();
  const { data: current } = await supabase.auth.getUser();
  if (!current.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers: NO_STORE });
  if (current.user.user_metadata?.must_change_password !== true) {
    return NextResponse.json({ error: "Not needed" }, { status: 400, headers: NO_STORE });
  }

  const { error } = await supabase.auth.updateUser({ password, data: { must_change_password: false } });
  if (error) {
    const same = /different|same/i.test(error.message);
    return NextResponse.json(
      { error: same ? "Choose a password different from your starting password" : "Could not change the password. Please try again." },
      { status: same ? 400 : 500, headers: NO_STORE }
    );
  }
  // New token without the flag (written to the cookies of this answer)
  const { error: refreshError } = await supabase.auth.refreshSession();
  if (refreshError) {
    // The password is saved, but this device still holds the old (flagged) login: a fresh sign-in fixes it
    console.warn("[set-password] session refresh failed:", refreshError.message);
    return NextResponse.json(
      { error: "Your new password is saved. Log out and sign in again with it." },
      { status: 409, headers: NO_STORE }
    );
  }

  const user = await getAuthUser();
  const res = NextResponse.json({ redirectUrl: user ? getRoleDashboardPath(user.role) : "/" }, { headers: NO_STORE });
  // The "change your starting password" reminder is done
  res.cookies.set("gp_pw_start", "", { path: "/", maxAge: 0 });
  return res;
}
