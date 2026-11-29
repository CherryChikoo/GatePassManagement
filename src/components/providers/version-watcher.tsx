"use client";

import { useEffect } from "react";
import { CLIENT_BUILD_VERSION, isStaleDeploymentError, offerRefresh, reloadForNewDeployment } from "@/lib/deployment";
import { isPassScreenHeld } from "@/lib/signed-out";

/** Away from the tab at least this long: a new version may load by itself (when nothing is in progress) */
const AWAY_RELOAD_MS = 10 * 60_000;

/** Something typed in a form on this screen: never reloaded over */
function hasUnsavedInput(): boolean {
  try {
    const fields = document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>(
      'textarea, input:not([type="hidden"]):not([type="checkbox"]):not([type="radio"]):not([type="button"]):not([type="submit"]):not([type="search"])'
    );
    for (const f of fields) {
      if (!f.disabled && !f.readOnly && f.value.trim() !== "") return true;
    }
  } catch {}
  return false;
}

/**
 * Keeps open tabs on the current deployment:
 * - compares its build version with /api/version when the tab becomes visible again (and every
 *   15 minutes). A newer one loads by itself only when the tab was away 10 minutes or more AND
 *   nothing is in progress (no typed form, no pass waiting / showing its QR); otherwise a small
 *   notice offers "Refresh" once;
 * - if a server action still fails with "not found on the server" (an old build), reloads — or,
 *   on the pass screen, offers the same notice.
 */
export function VersionWatcher() {
  useEffect(() => {
    if (CLIENT_BUILD_VERSION === "dev") return; // local development

    let checking = false;
    let hiddenAt = 0;
    let offered = false;
    const check = async (awayMs = 0) => {
      if (checking || document.visibilityState !== "visible") return;
      checking = true;
      try {
        const res = await fetch("/api/version", { cache: "no-store" });
        if (res.ok) {
          const { version } = await res.json();
          if (version && version !== "dev" && version !== CLIENT_BUILD_VERSION) {
            if (awayMs >= AWAY_RELOAD_MS && !isPassScreenHeld() && !hasUnsavedInput()) {
              if (reloadForNewDeployment()) return;
            }
            if (!offered) {
              offered = true;
              offerRefresh();
            }
          }
        }
      } catch {
        // offline — try again later
      } finally {
        checking = false;
      }
    };

    const onVisibility = () => {
      if (document.visibilityState === "hidden") {
        hiddenAt = Date.now();
        return;
      }
      const away = hiddenAt ? Date.now() - hiddenAt : 0;
      hiddenAt = 0;
      void check(away);
    };
    const onFocus = () => void check();
    const onRejection = (e: PromiseRejectionEvent) => {
      if (isStaleDeploymentError(e.reason)) reloadForNewDeployment();
    };

    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("focus", onFocus);
    window.addEventListener("unhandledrejection", onRejection);
    // Also checked on focus / tab return, so a slow timer is enough
    const interval = setInterval(() => void check(), 15 * 60_000);
    void check();

    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("unhandledrejection", onRejection);
      clearInterval(interval);
    };
  }, []);

  return null;
}
