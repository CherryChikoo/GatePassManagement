import { NextResponse } from "next/server";

/**
 * GET → { ok: true }. Does nothing itself: the proxy (src/lib/supabase/middleware.ts) answers 401
 * when the login is not accepted and otherwise renews the login cookie when it is due. The browser
 * calls it after a refused request, before retrying (src/lib/signed-out.ts: renewLogin).
 */
export const dynamic = "force-dynamic";

export function GET() {
  return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "private, no-store" } });
}
