"use client";

import { useState } from "react";
import { Check, Loader2, Sunrise, Sunset, TriangleAlert } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Time12Input } from "@/components/ui/time-field";
import { useT } from "@/components/providers/language-provider";
import { actionErrorMessage } from "@/lib/deployment";
import { cn } from "@/lib/utils";
import { saveHalfDaySettings } from "@/server/actions/faculty-pass-config";
import type { HalfDayTimings } from "@/lib/passes/faculty-window";

const ROWS = [
  [Sunrise, "Morning starts", "morningStart"],
  [Sunrise, "Morning ends", "morningEnd"],
  [Sunset, "Afternoon starts", "afternoonStart"],
  [Sunset, "Afternoon ends", "afternoonEnd"],
] as const;

/**
 * Faculty Half-Day CL session times (Admin, Gate Management): the gate uses them for Morning /
 * Afternoon passes. Saved on their own, only when something changed.
 */
export function HalfDayTimingsCard({ initial }: { initial: HalfDayTimings }) {
  const t = useT();
  const [saved, setSaved] = useState<HalfDayTimings>(initial);
  const [h, setH] = useState<HalfDayTimings>(initial);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ tone: "error" | "done"; text: string } | null>(null);
  const changed = ROWS.some(([, , k]) => h[k] !== saved[k]);

  const save = async () => {
    if (!changed) {
      setMsg({ tone: "error", text: t("Nothing has been changed") });
      return;
    }
    setSaving(true);
    setMsg(null);
    try {
      const res = await saveHalfDaySettings(h);
      if ("error" in res) setMsg({ tone: "error", text: t(res.error) });
      else {
        setSaved(h);
        setMsg({ tone: "done", text: t("Saved") });
      }
    } catch (err) {
      setMsg({ tone: "error", text: actionErrorMessage(err, t("Could not save")) });
    }
    setSaving(false);
  };

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-xs font-semibold uppercase tracking-wider text-orange-400">{t("Faculty pass timings")}</h2>
          <p className="mt-1 text-sm text-zinc-500">{t("Half-Day CL sessions: the gate uses these for Morning and Afternoon passes.")}</p>
        </div>
        <Button onClick={save} disabled={saving} className="w-full sm:w-auto">
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
          {t("Save timings")}
        </Button>
      </div>

      {msg && (
        <div
          role={msg.tone === "error" ? "alert" : "status"}
          className={cn(
            "flex w-fit max-w-full items-center gap-3 rounded-2xl border bg-white py-2.5 pl-2.5 pr-5 text-sm shadow-[0_12px_28px_-18px_rgba(16,24,40,0.35)]",
            msg.tone === "error" ? "border-red-500/20 text-red-600" : "border-emerald-500/20 text-emerald-700"
          )}
        >
          <span
            className={cn(
              "flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-white",
              msg.tone === "error" ? "bg-gradient-to-b from-[#ff6b5e] to-[#d92d20]" : "bg-gradient-to-b from-[#34d399] to-[#059669]"
            )}
          >
            {msg.tone === "error" ? <TriangleAlert className="h-4 w-4" /> : <Check className="h-4 w-4" />}
          </span>
          <span className="font-semibold">{msg.text}</span>
        </div>
      )}

      <Card>
        <CardContent className="@container grid grid-cols-1 p-0 lg:grid-cols-2 lg:divide-x lg:divide-zinc-800/70">
          {[ROWS.slice(0, 2), ROWS.slice(2)].map((half, i) => (
            <div key={i} className={cn("divide-y divide-zinc-800/70", i === 1 && "border-t border-zinc-800/70 lg:border-t-0")}>
              {half.map(([Icon, label, key]) => (
                <div key={key} className="flex flex-col gap-3 px-5 py-4 @[28rem]:flex-row @[28rem]:items-center">
                  <span className="flex min-w-0 flex-1 items-center gap-3">
                    <span className="icon-tile flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl">
                      <Icon className="h-[18px] w-[18px]" />
                    </span>
                    <span className="min-w-0 text-[15px] font-medium leading-snug text-zinc-100">{t(label)}</span>
                  </span>
                  <div className="w-full shrink-0 @[28rem]:w-64">
                    <Time12Input
                      value={h[key]}
                      onChange={(x) => {
                        setMsg(null);
                        setH({ ...h, [key]: x || h[key] });
                      }}
                      required
                    />
                  </div>
                </div>
              ))}
            </div>
          ))}
        </CardContent>
      </Card>
    </section>
  );
}
