/**
 * The guard cards of an enrolled gate tablet: names, ranks and photo addresses only (no emails,
 * phones or PIN data). Used by the tablet's sign-in page (sent with the page, so the cards show at
 * once) and by GET /api/gate-login/cards (the refresh when the shift changes). One database trip:
 * the guards, today's duty plan and each guard's latest rank are read together.
 */
import { prisma } from "@/lib/db/prisma";
import { currentShift } from "@/lib/gate-shifts";
import { istDateToInstant } from "@/lib/time/ist";

const RANK_ORDER = ["SUP", "H.G", "S.G"];

export type GateCard = { id: string; name: string; rank: string; avatar: string | null };
export type GateCardsData = { gate: string; shift: string; planned: boolean; onDuty: GateCard[]; all: GateCard[] };

export async function loadGateCards(device: { gateId: string; gateName: string }): Promise<GateCardsData> {
  const { shift, planDate } = currentShift();
  const start = istDateToInstant(planDate);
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
    // Only each guard's latest rank (one row per guard, not the whole history)
    prisma.$queryRaw<{ staff: string; rank: string | null }[]>`
      SELECT DISTINCT ON (data->>'staffId') data->>'staffId' AS staff, data->>'rank' AS rank
      FROM register_entries
      WHERE register = 'SECURITY_RANK' AND kind = 'ORIGINAL' AND data->>'staffId' IS NOT NULL
      ORDER BY data->>'staffId', created_at DESC`,
  ]);

  const rankOf = new Map(ranks.map((r) => [r.staff, r.rank ?? ""]));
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
  return { gate: device.gateName, shift, planned: onDuty.length > 0, onDuty: onDuty.length > 0 ? onDuty : cards, all: cards };
}
