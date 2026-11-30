"use server";

import { headers } from "next/headers";
import { getAuthUser, invalidateProfileCache } from "@/lib/auth/helpers";
import { checkRateLimit } from "@/lib/auth/rate-limiter";
import { signOutEverywhere } from "@/lib/auth/sign-out-all";
import { AUTH_SESSION_HEADER } from "@/lib/supabase/middleware";
import { notifyTopic } from "@/lib/realtime/notify";
import { personalTopic, SIGN_OUT_KEEP_PREFIX } from "@/lib/realtime/topics";

const SESSION_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Settings: signs the person out of every OTHER device and keeps this one. Not for Security
 * (they stay signed in; a gate tablet is a device, not a person's login).
 */
export async function signOutOtherDevices() {
  const user = await getAuthUser();
  if (!user) return { error: "Please sign in again." };
  if (user.role === "SECURITY") return { error: "This is not available for Security accounts." };
  if (!checkRateLimit(`sign-out-others:${user.userId}`, { maxAttempts: 10, windowMs: 15 * 60_000 }).allowed) {
    return { error: "Too many tries. Please wait a few minutes." };
  }
  const sessionId = (await headers()).get(AUTH_SESSION_HEADER);
  if (!sessionId || !SESSION_ID.test(sessionId)) return { error: "Please sign in again." };
  try {
    await signOutEverywhere(user.userId, { name: user.name, role: "Self" }, sessionId);
  } catch (err: any) {
    console.error("[signOutOtherDevices] failed:", err?.message);
    return { error: "Could not sign out the other devices. Please try again." };
  }
  invalidateProfileCache(user.userId);
  // Their other open screens sign themselves out at once; this one ignores it (same session id)
  notifyTopic(personalTopic(user.userId), `${SIGN_OUT_KEEP_PREFIX}${sessionId}`);
  return { success: true };
}
