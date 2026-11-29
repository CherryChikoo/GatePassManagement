"use client";

import { useState } from "react";
import { SlideTabs } from "@/components/ui/slide-tabs";
import { PassesSection } from "@/components/requests/passes-section";
import { useT } from "@/components/providers/language-provider";
import { ActivityClient } from "./client";

/**
 * Admin's Activity Logs: the view-only Passes screen (every pass on campus), and
 * beside it the gate log with its Entries, Exits and Visitors tabs (unchanged).
 */
export function AdminActivityShell({ user, today, initialView, initialDate }: { user: any; today: string; initialView?: string; initialDate?: string }) {
  const t = useT();
  const [part, setPart] = useState<"PASSES" | "GATE">("PASSES");
  return (
    <div className="space-y-5">
      <div className="mx-auto w-full max-w-7xl">
        <SlideTabs
          label={t("Activity Logs")}
          value={part}
          onChange={setPart}
          options={[
            { id: "PASSES", label: t("Passes") },
            { id: "GATE", label: t("Gate log and visitors") },
          ]}
          className="w-full sm:w-[420px]"
        />
      </div>
      {part === "PASSES" ? <PassesSection role="ADMIN" today={today} initialView={initialView} initialDate={initialDate} /> : <ActivityClient user={user} />}
    </div>
  );
}
