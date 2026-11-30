import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { getGateDevice } from "@/lib/auth/gate-device";
import { currentShift } from "@/lib/gate-shifts";
import { istDateToInstant } from "@/lib/time/ist";

/**
 * GET /api/gate-login/cards: the guard cards of an enrolled gate tablet, in ONE request.
 * Only names, ranks and photo addresses (no emails, phones or PIN data). Refused unless the
 * browser holds a genuine, not-revoked gate-tablet token.
 */
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "private, no-store" };
const RANK_ORDER = ["SUP", "H.G", "S.G"];

export async function GET() {
  const device = await getGateDevice();
  if (!device) return NextResponse.json({ error: "Not a gate tablet" }, { status: 403, headers: NO_STORE });

  const { shift, planDate } = currentShift();
  const start = istDateToInstant(planDate);
  try {
    const [staff, plan, ranks] = await Promise.all([
      prisma.securityStaff.findMany({
        where: { gateId: device.gateId, profile: { active: true, role: "SECURITY" } },
        take: 200,
        select: { id: true, isHead: true, profile: { select: { id: true, name: true, avatarUpdatedAt: true } } },
      }),
      prisma.registerEntry.findMany({
        where: { register: "SECURITY_DUTY", kind: "ORIGINAL", entryDate: { gte: start, lt: new Date(start.getTime() + 86_400_000) } },
        take: 500,
        select: { data: true },
      }),
      prisma.registerEntry.findMany({
        where: { register: "SECURITY_RANK", kind: "ORIGINAL" },
        orderBy: { createdAt: "desc" },
        take: 2000,
        select: { data: true },
      }),
    ]);

    const rankOf = new Map<string, string>();
    for (const r of ranks) {
      const d = (r.data ?? {}) as { staffId?: string; rank?: string };
      if (d.staffId && !rankOf.has(d.staffId)) rankOf.set(d.staffId, d.rank ?? "");
    }
    const cards = staff
      .map((s) => ({
        id: s.id,
        name: s.profile.name,
        rank: rankOf.get(s.id) || (s.isHead ? "H.G" : "S.G"),
        avatar: s.profile.avatarUpdatedAt ? `/avatar/${s.profile.id}?v=${s.profile.avatarUpdatedAt.getTime()}` : null,
      }))
      .sort((a, b) => {
        const ra = RANK_ORDER.indexOf(a.rank);
        const rb = RANK_ORDER.indexOf(b.rank);
        return (ra < 0 ? 99 : ra) - (rb < 0 ? 99 : rb) || a.name.localeCompare(b.name);
      });

    const onShift = new Set<string>();
    for (const r of plan) {
      const d = (r.data ?? {}) as { shift?: string; staffId?: string };
      if (d.shift === shift && d.staffId) onShift.add(d.staffId);
    }
    const onDuty = cards.filter((c) => onShift.has(c.id));
    // No plan for this shift (or nobody of this gate in it): everyone is shown
    return NextResponse.json(
      {
        gate: device.gateName,
        shift,
        planned: onDuty.length > 0,
        onDuty: onDuty.length > 0 ? onDuty : cards,
        all: cards,
      },
      { headers: NO_STORE }
    );
  } catch {
    return NextResponse.json({ error: "Could not load" }, { status: 500, headers: NO_STORE });
  }
}
