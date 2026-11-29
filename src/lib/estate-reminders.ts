"use client";

import { useGateData } from "@/lib/gate-cache";
import { callGate } from "@/lib/gate-call";
import { useLiveTopics } from "@/lib/realtime/live";
import { BILL_BOOKS, COOLIE_BOOKS } from "@/lib/registers/definitions";
import { VEHICLE_BOOK } from "@/lib/registers/work-vehicle";
import type { EstateReminders } from "@/server/actions/registers";

/** Any save in a bill, vehicle or coolie book refreshes the counts (no polling) */
export const ESTATE_REMINDER_TOPICS = [...BILL_BOOKS, VEHICLE_BOOK, ...COOLIE_BOOKS].map((k) => `reg:${k}`).concat("estate");

/** The estate reminder counts (one call, shared by the tiles and the sidebar badges). `enabled` false = nothing is loaded. */
export function useEstateReminders(enabled = true) {
  const { data } = useGateData<EstateReminders>(
    enabled ? "estate-reminders" : null,
    () => callGate("getEstateReminders", [], 15_000) as Promise<EstateReminders>,
    ESTATE_REMINDER_TOPICS
  );
  // Keeps the live connection open while this is shown
  useLiveTopics(enabled ? ESTATE_REMINDER_TOPICS : [], () => {});
  return data && "success" in data ? data : null;
}
