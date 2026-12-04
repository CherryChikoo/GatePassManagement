"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Users, Lock, Phone, User, Save } from "lucide-react";
import { useT } from "@/components/providers/language-provider";
import { actionErrorMessage } from "@/lib/deployment";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Banner } from "@/components/ui/banner";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/primitives";
import { updateMyParentDetails } from "@/server/actions/student-profile";
import { useAppStore } from "@/stores/app-store";
import { selfParentProblem, SELF_PARENT_KEYS, type SelfParent, type SelfParentKey } from "@/lib/students/parent-self";

type Saved = Partial<Record<SelfParentKey, string | null>>;

/** A student's parents / guardian. A saved mobile number is locked (HOD or Admin changes it). */
export function ParentsCard({ saved, ownPhone }: { saved: Saved; ownPhone?: string }) {
  const t = useT();
  const router = useRouter();
  const [vals, setVals] = useState<SelfParent>(() => {
    const o = {} as SelfParent;
    for (const k of SELF_PARENT_KEYS) o[k] = saved[k] ?? "";
    return o;
  });
  // Numbers saved before this screen was opened (locked)
  const [lockedSaved, setLockedSaved] = useState<Saved>(saved);
  const isLocked = (k: SelfParentKey) => !!(lockedSaved[k] ?? "").trim();
  const [guardianOn, setGuardianOn] = useState(
    !!((saved.guardianName ?? "") || (saved.guardianPhone ?? "") || (saved.guardianRelation ?? ""))
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const set = (k: SelfParentKey) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setDone(false);
    setVals((p) => ({ ...p, [k]: e.target.value }));
  };
  const anyLocked = isLocked("fatherPhone") || isLocked("motherPhone") || isLocked("guardianPhone");

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setDone(false);
    const problem = selfParentProblem(vals, guardianOn, ownPhone, lockedSaved);
    if (problem) {
      setError(problem);
      return;
    }
    setBusy(true);
    try {
      const r = await updateMyParentDetails({ ...vals, guardianOn });
      if ("error" in r) {
        setError(r.error);
      } else {
        setDone(true);
        setLockedSaved((p) => {
          const n = { ...p };
          for (const k of ["fatherPhone", "motherPhone", "guardianPhone"] as const) {
            if (!(n[k] ?? "").trim() && vals[k].trim() && (k !== "guardianPhone" || guardianOn)) n[k] = vals[k];
          }
          return n;
        });
        // Other screens (home reminder) read the same stored student data
        useAppStore.getState().refresh(true);
        router.refresh();
      }
    } catch (err: any) {
      setError(actionErrorMessage(err, t("Failed to update settings")));
    } finally {
      setBusy(false);
    }
  }

  const phoneField = (k: "fatherPhone" | "motherPhone" | "guardianPhone", label: string) => (
    <Input
      label={label}
      name={k}
      type="tel"
      inputMode="numeric"
      autoComplete="off"
      maxLength={15}
      value={vals[k]}
      onChange={set(k)}
      disabled={isLocked(k)}
      icon={isLocked(k) ? <Lock className="h-4 w-4" /> : <Phone className="h-4 w-4" />}
    />
  );

  return (
    <Card>
      <CardHeader className="border-b border-zinc-800/80 pb-4">
        <CardTitle className="text-base font-medium flex items-center gap-2 text-zinc-100">
          <span className="icon-tile flex h-8 w-8 items-center justify-center rounded-full">
            <Users className="h-4 w-4" />
          </span>
          {t("Parents & guardian")}
        </CardTitle>
      </CardHeader>
      <CardContent className="p-5 sm:p-6">
        <form onSubmit={save} className="space-y-5">
          {error && <Banner tone="error" keep>{t(error)}</Banner>}
          {done && <Banner tone="success">{t("Parent details saved.")}</Banner>}

          <div className="@container"><div className="grid grid-cols-1 gap-4 @md:grid-cols-2">
            <Input label={t("Father's name")} name="fatherName" maxLength={100} value={vals.fatherName} onChange={set("fatherName")} autoCapitalize="words" icon={<User className="h-4 w-4" />} />
            {phoneField("fatherPhone", t("Father's mobile"))}
            <Input label={t("Mother's name")} name="motherName" maxLength={100} value={vals.motherName} onChange={set("motherName")} autoCapitalize="words" icon={<User className="h-4 w-4" />} />
            {phoneField("motherPhone", t("Mother's mobile"))}
          </div></div>

          <div className="flex min-h-[44px] items-center justify-between gap-3 rounded-2xl border border-zinc-800 bg-zinc-950 px-4 py-2.5">
            <span className="text-sm font-medium text-zinc-100">{t("Guardian")}</span>
            <Switch
              on={guardianOn}
              onChange={(v) => {
                setDone(false);
                setGuardianOn(v);
              }}
              disabled={isLocked("guardianPhone")}
              label={t("Guardian")}
            />
          </div>
          {guardianOn && (
            <div className="@container"><div className="grid grid-cols-1 gap-4 @md:grid-cols-2">
              <Input label={t("Guardian's name")} name="guardianName" maxLength={100} value={vals.guardianName} onChange={set("guardianName")} autoCapitalize="words" icon={<User className="h-4 w-4" />} />
              <Input label={t("Guardian's relation")} name="guardianRelation" maxLength={50} value={vals.guardianRelation} onChange={set("guardianRelation")} autoCapitalize="words" />
              {phoneField("guardianPhone", t("Guardian's mobile"))}
            </div></div>
          )}

          <Textarea label={t("Home address")} name="homeAddress" maxLength={300} rows={3} value={vals.homeAddress} onChange={set("homeAddress")} />

          {anyLocked && (
            <p className="flex items-center gap-2 text-sm font-medium text-zinc-400">
              <Lock className="h-4 w-4 shrink-0" />
              {t("Ask your HOD or the Admin to change it")}
            </p>
          )}

          <div className="flex justify-end border-t border-zinc-800/80 pt-5">
            <Button type="submit" disabled={busy} className="min-h-[44px] w-full sm:w-auto sm:px-8">
              <Save className="h-4 w-4" />
              {busy ? t("Saving Changes...") : t("Save")}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
