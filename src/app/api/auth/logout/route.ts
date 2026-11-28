import { NextResponse, after, type NextRequest } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { invalidateProfileCache } from "@/lib/auth/helpers";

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
  // Answered at once (the cookies are cleared on this answer, so the device is signed out
  // immediately); ending the login at Supabase runs right after the answer is sent — a slow
  // Supabase reply no longer keeps the person waiting on "Signing out…"
  after(async () => {
    try {
      const supabase = await createServerSupabaseClient();
      const { data } = await supabase.auth.getClaims();
      const userId = (data?.claims?.sub as string) || null;
      // This device only (scope "local"): other signed-in devices stay signed in
      await supabase.auth.signOut({ scope: "local" });
      if (userId) invalidateProfileCache(userId);
    } catch {
      // Already signed out / Auth unreachable: the cookies were cleared on the answer anyway
    }
  });

  // Clear-Site-Data "cache": the browser drops its saved copies of this site's pages (also the
  // Back / swipe snapshots), so going back after signing out can never show the old screens
  const res = NextResponse.json({ success: true }, { headers: { "Cache-Control": "no-store", "Clear-Site-Data": '"cache"' } });
  for (const c of req.cookies.getAll()) {
    if (c.name.startsWith("sb-") && c.name.includes("auth-token")) {
      res.cookies.set(c.name, "", { path: "/", maxAge: 0 });
    }
  }
  return res;
}
