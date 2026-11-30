import { NextResponse, after, type NextRequest } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { invalidateProfileCache } from "@/lib/auth/helpers";
import { prisma } from "@/lib/db/prisma";
import { LOGGED_OUT_COOKIE } from "@/lib/supabase/middleware";
import { GATE_DEVICE_COOKIE, deviceIdFromToken } from "@/lib/auth/gate-device";

/**
 * Sign out (POST). A plain request rather than a server action:
 * - it never waits behind another action still running on the page, and
 * - the proxy skips its session refresh for this path (src/lib/supabase/middleware.ts),
 *   so a refreshed login cookie can never be written back on the same response
 *   that deletes it — which left people signed in on the first try.
 * Every Supabase login cookie is cleared; the browser then replaces the page
 * with /login (stores/app-store.ts: logoutAndClear).
 */
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  // This device's push subscription (sent by the browser), removed after the answer
  let pushEndpoint: string | null = null;
  try {
    const body = (await req.json()) as { pushEndpoint?: unknown };
    if (typeof body?.pushEndpoint === "string" && body.pushEndpoint.startsWith("https://") && body.pushEndpoint.length < 1000) pushEndpoint = body.pushEndpoint;
  } catch {}
  // Answered at once (the cookies are cleared on this answer, so the device is signed out
  // immediately); ending the login at Supabase runs right after the answer is sent — a slow
  // Supabase reply no longer keeps the person waiting on "Signing out…"
  after(async () => {
    try {
      const supabase = await createServerSupabaseClient();
      const { data } = await supabase.auth.getClaims();
      const userId = (data?.claims?.sub as string) || null;
      if (userId && pushEndpoint) {
        await prisma.pushSubscription.deleteMany({ where: { endpoint: pushEndpoint, profile: { userId } } }).catch(() => {});
      }
      // This device only (scope "local"): other signed-in devices stay signed in
      await supabase.auth.signOut({ scope: "local" });
      if (userId) invalidateProfileCache(userId);
    } catch {
      // Already signed out / Auth unreachable: the cookies were cleared on the answer anyway
    }
  });

  // No Clear-Site-Data here: Chrome empties the whole cache before the answer reaches the page
  // (seconds, then a timeout). Back / swipe safety comes from the page blanking + pageshow reload.
  // A gate tablet (genuine signed cookie) goes back to the guard cards instead of the sign-in page
  const onGateTablet = !!(await deviceIdFromToken(req.cookies.get(GATE_DEVICE_COOKIE)?.value));
  const res = NextResponse.json({ success: true, ...(onGateTablet ? { to: "/gate-login" } : {}) }, { headers: { "Cache-Control": "no-store" } });
  // For a minute the proxy treats this device as signed out and never renews the login, so a
  // request that was already in flight cannot bring the login cookie back
  res.cookies.set(LOGGED_OUT_COOKIE, "1", { path: "/", maxAge: 60, httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production" });
  for (const c of req.cookies.getAll()) {
    if (c.name.startsWith("sb-") && c.name.includes("auth-token")) {
      res.cookies.set(c.name, "", { path: "/", maxAge: 0 });
    }
  }
  return res;
}
