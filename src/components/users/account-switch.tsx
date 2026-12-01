"use client";

import { useEffect, useState } from "react";
import { Ban, CircleCheck } from "lucide-react";
import { Modal, Textarea } from "@/components/ui/primitives";
import { Button } from "@/components/ui/button";
import { useT } from "@/components/providers/language-provider";
import { actionErrorMessage } from "@/lib/deployment";
import { getAccountDisabledInfo, toggleUserActive } from "@/server/actions/admin";

export type DisabledInfo = { reason: string; by: string; at: string } | null;
export type SwitchTarget = { id: string; name: string; active: boolean };

const MAX = 300;

/**
 * Disable / enable an account. Disabling needs a typed reason (2-300 characters, kept with who and
 * when); enabling takes an optional short note. The text is never touched while typing, so Telugu and
 * voice typing work. onDone gets the server answer (success only).
 */
export function AccountSwitchDialog({
  target,
  onClose,
  onDone,
}: {
  target: SwitchTarget | null;
  onClose: () => void;
  onDone: (target: SwitchTarget, res: { disabledInfo: DisabledInfo }) => void;
}) {
  const t = useT();
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const id = target?.id;

  useEffect(() => {
    setReason("");
    setError(null);
  }, [id]);

  if (!target) return null;
  const disabling = target.active;
  const clean = reason.trim();
  const tooShort = disabling && clean.length < 2;

  function close() {
    if (busy) return;
    onClose();
  }

  async function confirm() {
    if (!target || tooShort || reason.length > MAX + 100) return;
    setBusy(true);
    setError(null);
    try {
      const res: any = await toggleUserActive(target.id, clean);
      if (res?.error) setError(res.error);
      else {
        onDone(target, { disabledInfo: res?.disabledInfo ?? null });
        onClose();
      }
    } catch (err) {
      setError(actionErrorMessage(err, t("Could not change the account status. Please try again.")));
    }
    setBusy(false);
  }

  return (
    <Modal open onClose={close} className="max-w-md">
      <div className="flex flex-col items-center p-2 text-center sm:p-4">
        <div
          className={
            "mb-4 flex h-14 w-14 items-center justify-center rounded-full " +
            (disabling ? "bg-red-500/10 text-red-500" : "bg-emerald-500/10 text-emerald-600")
          }
        >
          {disabling ? <Ban className="h-7 w-7" /> : <CircleCheck className="h-7 w-7" />}
        </div>
        <h2 className="text-xl font-medium text-zinc-100">
          {disabling ? t("Disable {name}?", { name: target.name }) : t("Enable {name}?", { name: target.name })}
        </h2>
        <p className="mt-2 text-sm text-zinc-500">
          {disabling
            ? t("They are signed out at once and cannot sign in until the account is enabled again.")
            : t("They can sign in again.")}
        </p>
        <div className="mt-5 w-full text-left">
          <Textarea
            label={disabling ? t("Reason for disabling") : t("Note (optional)")}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            rows={3}
            maxLength={MAX + 100}
            placeholder={disabling ? t("Why is this account being disabled?") : t("Why is it being enabled again?")}
            disabled={busy}
            autoFocus
          />
          <p className={"mt-1 text-right text-[11px] " + (clean.length > MAX ? "text-red-500" : "text-zinc-500")}>
            {clean.length}/{MAX}
          </p>
        </div>
        {error && (
          <div
            role="alert"
            className="mt-3 flex w-full items-center gap-2.5 rounded-2xl border border-red-500/25 bg-white px-4 py-3 text-left text-sm font-semibold text-red-600 shadow-[0_10px_24px_-18px_rgba(217,45,32,0.55)]"
          >
            {error}
          </div>
        )}
        <div className="mt-5 flex w-full flex-col-reverse gap-3 sm:flex-row">
          <Button type="button" variant="outline" className="flex-1" onClick={close} disabled={busy}>
            {t("Cancel")}
          </Button>
          <Button
            type="button"
            className="flex-1"
            onClick={confirm}
            loading={busy}
            disabled={tooShort || clean.length > MAX}
          >
            {disabling ? t("Disable account") : t("Enable account")}
          </Button>
        </div>
      </div>
    </Modal>
  );
}

const cache = new Map<string, DisabledInfo>();

/** "Disabled · reason · by name · time" for a disabled account (read when shown; null while unknown) */
export function DisabledNote({
  profileId,
  info,
  className = "",
}: {
  profileId: string;
  /** Known already (just disabled): shown without a read */
  info?: DisabledInfo;
  className?: string;
}) {
  const t = useT();
  const [read, setRead] = useState<DisabledInfo | undefined>(() => info ?? cache.get(profileId));
  useEffect(() => {
    if (info) {
      cache.set(profileId, info);
      setRead(info);
      return;
    }
    if (cache.has(profileId)) {
      setRead(cache.get(profileId));
      return;
    }
    let live = true;
    getAccountDisabledInfo(profileId)
      .then((r) => {
        cache.set(profileId, r ?? null);
        if (live) setRead(r ?? null);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [profileId, info]);

  if (!read) return null;
  const when = read.at
    ? new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", hour12: true, timeZone: "Asia/Kolkata" }).format(new Date(read.at))
    : "";
  return (
    <p className={"break-words text-xs text-red-700 " + className}>
      <span className="font-semibold">{t("Disabled")}</span> · {read.reason} · {t("by")} {read.by}
      {when ? ` · ${when}` : ""}
    </p>
  );
}

/** Forget a stored note (after enable / disable) so the next read is fresh */
export function forgetDisabledNote(profileId: string) {
  cache.delete(profileId);
}
