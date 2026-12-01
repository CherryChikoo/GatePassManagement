"use client";

import { useState } from "react";
import { BellRing, CalendarClock, Check, Hourglass, Loader2, Moon, RotateCcw, Sunrise, Sunset, TriangleAlert, Users, type LucideIcon } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ThemedSelect } from "@/components/ui/themed-select";
import { Time12Input } from "@/components/ui/time-field";
import { Switch } from "@/components/ui/switch";
import { BackButton } from "@/components/ui/back-button";
import { useT } from "@/components/providers/language-provider";
import { actionErrorMessage } from "@/lib/deployment";
import { cn } from "@/lib/utils";
import type { NotificationTimers } from "@/lib/notifications/config";
import { saveNotificationSettings } from "@/server/actions/notification-config";
import { saveHalfDaySettings } from "@/server/actions/faculty-pass-config";
import type { HalfDayTimings } from "@/lib/passes/faculty-window";

/** Section label, as on the dashboards */
function SectionLabel({ children }: { children: React.ReactNode }) {
  return <h2 className="text-xs font-semibold uppercase tracking-wider text-orange-400">{children}</h2>;
}

/** One setting: coral icon tile, a one-line name, its control on the right */
function Row({ icon: Icon, label, children, dim, inline }: { icon: LucideIcon; label: string; children: React.ReactNode; dim?: boolean; inline?: boolean }) {
  return (
    // A switch (inline) always sits on the right of its name; wider controls drop under it in a narrow card
    <div className={cn("flex gap-3 px-5 py-4", inline ? "flex-row items-center" : "flex-col @[28rem]:flex-row @[28rem]:items-center", dim && "opacity-50")}>
      <span className="flex min-w-0 flex-1 items-center gap-3">
        <span className="icon-tile flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl">
          <Icon className="h-[18px] w-[18px]" />
        </span>
        <span className="min-w-0 text-[15px] font-medium leading-snug text-zinc-100">{label}</span>
      </span>
      <div className="flex shrink-0 items-center @[28rem]:justify-end">{children}</div>
    </div>
  );
}

export function NotificationsClient({ initial, halfDay }: { initial: NotificationTimers; halfDay: HalfDayTimings }) {
  const t = useT();
  const [v, setV] = useState<NotificationTimers>(initial);
  const [h, setH] = useState<HalfDayTimings>(halfDay);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ tone: "error" | "done"; text: string } | null>(null);

  const save = async () => {
    setSaving(true);
    setMsg(null);
    try {
      const res = await saveNotificationSettings(v);
      const half = "error" in res ? res : await saveHalfDaySettings(h);
      setMsg("error" in half ? { tone: "error", text: t(half.error) } : { tone: "done", text: t("Saved") });
    } catch (err) {
      setMsg({ tone: "error", text: actionErrorMessage(err, t("Could not save")) });
    }
    setSaving(false);
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6 animate-fade-in">
      <div className="space-y-3">
        <BackButton href="/admin" label="Back to Dashboard" className="-ml-2" />
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h1 className="text-3xl sm:text-4xl font-light tracking-tight text-zinc-100">{t("Notifications")}</h1>
          <Button size="lg" onClick={save} disabled={saving} className="hidden sm:inline-flex">
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
            {t("Save")}
          </Button>
        </div>
      </div>

      {msg && (
        <div
          role={msg.tone === "error" ? "alert" : "status"}
          // A compact white card (not a full-width tinted strip): coloured icon tile + message
          className={cn(
            "flex w-fit max-w-full items-center gap-3 rounded-2xl border bg-white py-2.5 pl-2.5 pr-5 text-sm shadow-[0_12px_28px_-18px_rgba(16,24,40,0.35)] animate-in fade-in-0 slide-in-from-top-2 duration-200",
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

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
      <section className="space-y-3">
        <SectionLabel>{t("Visitors")}</SectionLabel>
        <Card>
          <CardContent className="@container divide-y divide-zinc-800/70 p-0">
            <Row icon={Hourglass} label={t("Visitor still inside after")}>
              <div className="w-full @[28rem]:w-44">
                <ThemedSelect aria-label={t("Visitor still inside after")} value={String(v.overstayHours)} onChange={(e) => setV({ ...v, overstayHours: Number(e.target.value) })}>
                  {Array.from({ length: 12 }, (_, i) => i + 1).map((h) => (
                    <option key={h} value={h}>{`${h} ${h === 1 ? "hour" : "hours"}`}</option>
                  ))}
                </ThemedSelect>
              </div>
            </Row>
            <Row icon={RotateCcw} label={t("Remind Security every")}>
              <div className="w-full @[28rem]:w-44">
                <ThemedSelect aria-label={t("Remind Security every")} value={String(v.reminderMinutes)} onChange={(e) => setV({ ...v, reminderMinutes: Number(e.target.value) })}>
                  <option value="30">30 min</option>
                  <option value="60">1 hour</option>
                  <option value="120">2 hours</option>
                </ThemedSelect>
              </div>
            </Row>
          </CardContent>
        </Card>
      </section>

      <section className="space-y-3">
        <SectionLabel>{t("Hostel")}</SectionLabel>
        <Card>
          <CardContent className="@container p-0">
            <Row icon={Moon} label={t("Curfew list to wardens at")}>
              <div className="w-full @[28rem]:w-64">
                <Time12Input value={v.curfewTime} onChange={(x) => setV({ ...v, curfewTime: x || v.curfewTime })} required />
              </div>
            </Row>
          </CardContent>
        </Card>
      </section>

      <section className="space-y-3">
        <SectionLabel>{t("Summaries")}</SectionLabel>
        <Card>
          <CardContent className="@container divide-y divide-zinc-800/70 p-0">
            <Row icon={CalendarClock} label={t("Morning summary")} inline>
              <Switch on={v.summariesOn} onChange={(x) => setV({ ...v, summariesOn: x })} label={t("Morning summary")} />
            </Row>
            <Row icon={BellRing} label={t("Send at")} dim={!v.summariesOn}>
              <div className="w-full @[28rem]:w-64">
                <Time12Input value={v.summaryTime} onChange={(x) => setV({ ...v, summaryTime: x || v.summaryTime })} required />
              </div>
            </Row>
            <Row icon={Users} label={t("Mentee alerts")} inline>
              <Switch on={v.menteeAlertsOn} onChange={(x) => setV({ ...v, menteeAlertsOn: x })} label={t("Mentee alerts")} />
            </Row>
          </CardContent>
        </Card>
      </section>

      <section className="space-y-3">
        <SectionLabel>{t("Half-Day CL")}</SectionLabel>
        <Card>
          <CardContent className="@container divide-y divide-zinc-800/70 p-0">
            {(
              [
                [Sunrise, "Morning starts", "morningStart"],
                [Sunrise, "Morning ends", "morningEnd"],
                [Sunset, "Afternoon starts", "afternoonStart"],
                [Sunset, "Afternoon ends", "afternoonEnd"],
              ] as const
            ).map(([icon, label, key]) => (
              <Row key={key} icon={icon} label={t(label)}>
                <div className="w-full @[28rem]:w-64">
                  <Time12Input value={h[key]} onChange={(x) => setH({ ...h, [key]: x || h[key] })} required />
                </div>
              </Row>
            ))}
          </CardContent>
        </Card>
      </section>

      </div>

      {/* Phones: Save at the end (wider screens have it beside the title) */}
      <div className="sm:hidden">
        <Button size="lg" onClick={save} disabled={saving} className="w-full">
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
          {t("Save")}
        </Button>
      </div>
    </div>
  );
}
