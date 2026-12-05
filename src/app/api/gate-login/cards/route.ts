import { NextResponse } from "next/server";
import { getGateDevice } from "@/lib/auth/gate-device";
import { loadGateCards } from "@/lib/auth/gate-cards";

/**
 * GET /api/gate-login/cards: the guard cards of an enrolled gate tablet, in ONE request.
 * Only names, ranks and photo addresses (no emails, phones or PIN data). Refused unless the
 * browser holds a genuine, not-revoked gate-tablet token.
 */
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "private, no-store" };

export async function GET() {
  const device = await getGateDevice();
  if (!device) return NextResponse.json({ error: "Not a gate tablet" }, { status: 403, headers: NO_STORE });

  try {
    return NextResponse.json(await loadGateCards(device), { headers: NO_STORE });
  } catch {
    return NextResponse.json({ error: "Could not load" }, { status: 500, headers: NO_STORE });
  }
}
