/**
 * Work vehicles: when the Civil Engineer or Civil Supervisor does something on a
 * vehicle (start, break, photo, end, out, paid), the other role gets an alert.
 * Server only. Sent after the response, like the other alerts; one row per
 * person, never twice (the dedupe key is the action's one-time token).
 */
import { after } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { pingUsersNow } from "@/lib/realtime/notify";
import { saveNotifications, settleNotifications, type NoteInput } from "./send";

export type VehicleAction = "START" | "PAUSE" | "RESUME" | "HOUR_PHOTO" | "MISSED" | "FINISH" | "OUT" | "PAID";

const TITLES: Record<VehicleAction, string> = {
  START: "Vehicle started",
  PAUSE: "Vehicle on break",
  RESUME: "Vehicle work resumed",
  HOUR_PHOTO: "Vehicle hour photo taken",
  MISSED: "Vehicle hour photo missed",
  FINISH: "Vehicle work ended",
  OUT: "Vehicle marked Out",
  PAID: "Vehicle marked paid",
};

/** Who gets the alert: the other of the two roles (Admin acting alerts both) */
function recipientRoles(actorRole: string): ("CIVIL_ENGINEER" | "CIVIL_SUPERVISOR")[] {
  if (actorRole === "CIVIL_SUPERVISOR") return ["CIVIL_ENGINEER"];
  if (actorRole === "CIVIL_ENGINEER") return ["CIVIL_SUPERVISOR"];
  return ["CIVIL_ENGINEER", "CIVIL_SUPERVISOR"];
}

async function send(actor: { id: string; name: string; role: string }, action: VehicleAction, vehicle: string, token: string, settle: string[]) {
  // Alerts this step answers (e.g. "waiting to start" once it is started) are marked done
  if (settle.length) await settleNotifications(settle);
  try {
    const people = await prisma.profile.findMany({
      where: { role: { in: recipientRoles(actor.role) }, active: true, id: { not: actor.id } },
      select: { id: true, userId: true },
      take: 40,
    });
    const notes: NoteInput[] = people.map((p) => ({
      profileId: p.id,
      userId: p.userId,
      kind: "system",
      level: "INFO",
      title: `${TITLES[action]} — ${vehicle}`,
      body: `by ${actor.name}`,
      link: "/estate/vehicles",
      dedupeKey: `vehact:${token}`,
    }));
    await saveNotifications(notes, pingUsersNow);
  } catch (err: any) {
    console.warn("[notify] vehicle alert failed:", err?.message);
  }
}

export function notifyVehicleAction(actor: { id: string; name: string; role: string }, action: VehicleAction, vehicle: string, token: string, settle: string[] = []) {
  const job = () => send(actor, action, vehicle, token, settle);
  try {
    after(job);
  } catch {
    void job();
  }
}
