"use client";

/**
 * Head Security: "Add security guard" card on the Registers list. Tapping it opens one short form
 * (name, mobile, rank); saving makes the guard's login at once. The guard then signs in on the gate
 * tablet with their name card and PIN (= the first 4 digits of their mobile).
 */
import { useEffect, useRef, useState } from "react";
import { Camera, CheckCircle2, KeyRound, Loader2, Mail, UserPlus, X } from "lucide-react";
import { squareAvatar } from "@/lib/images/compress-photo";
import { useT } from "@/components/providers/language-provider";
import { Modal } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";
import { actionErrorMessage } from "@/lib/deployment";
import { addGuardByHead, checkGuardEmail } from "@/server/actions/gate-tablet";

const RANKS = ["SUP", "H.G", "S.G", "L.G"] as const;
const FIELD =
  "h-14 w-full rounded-2xl border-[1.5px] border-zinc-700 bg-white px-4 text-lg font-semibold text-zinc-100 outline-none placeholder:font-normal placeholder:text-zinc-500 focus:border-orange-500 focus:ring-4 focus:ring-orange-500/15";

/** The card in the Staff section (same size as the other register cards) */
export function AddGuardTile() {
  const t = useT();
  const [open, setOpen] = useState(false);
  return (
    <li className="relative min-w-0 rounded-3xl [contain:layout]">
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex h-full min-h-[8.5rem] w-full flex-col gap-2 rounded-3xl border-[1.5px] border-emerald-500/50 bg-emerald-50 p-3.5 text-left shadow-card transition-[background-color,transform] hover:bg-emerald-100 active:scale-[0.98]"
      >
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-emerald-600 text-white">
          <UserPlus className="h-6 w-6" aria-hidden="true" />
        </span>
        <span className="text-balance break-words text-base font-bold leading-snug text-zinc-100 [hyphens:manual] sm:text-lg">{t("Add security guard")}</span>
      </button>
      {open && <AddGuardForm onClose={() => setOpen(false)} />}
    </li>
  );
}

const EMAIL_DOMAIN = "@rcee.ac.in";

/** "K. Ramesh Babu" → "rameshbabu" (initials left out), like the other guards' sign-in names */
function emailNameFrom(name: string): string {
  const words = name.toLowerCase().replace(/[^a-z\s.]/g, " ").split(/[\s.]+/).filter(Boolean);
  const main = words.filter((w) => w.length > 1);
  return (main.length ? main : words).join("").slice(0, 30);
}

/** What may be typed before @rcee.ac.in: small letters, numbers, dot, dash, underscore */
const cleanEmailName = (v: string) => v.toLowerCase().replace(/@.*$/, "").replace(/[^a-z0-9._-]/g, "").slice(0, 40);

function AddGuardForm({ onClose }: { onClose: () => void }) {
  const t = useT();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [rank, setRank] = useState<(typeof RANKS)[number]>("S.G");
  // Sign-in email: the part before @rcee.ac.in, made from the name until it is typed in by hand
  const [emailName, setEmailName] = useState("");
  const [emailTouched, setEmailTouched] = useState(false);
  const typedEmailName = emailTouched ? emailName : emailNameFrom(name);
  // Checked while typing (a moment after the last key): free, or the first free one (name2, name3…)
  const [check, setCheck] = useState<{ for: string; name: string; free: boolean; suggestion: string; nameTaken: boolean } | null>(null);
  useEffect(() => {
    if (!typedEmailName) return;
    let stop = false;
    const id = setTimeout(async () => {
      try {
        const res = await checkGuardEmail(typedEmailName, name);
        if (!stop && !("error" in res)) setCheck({ for: typedEmailName, name: name.trim(), free: res.free, suggestion: res.suggestion, nameTaken: res.nameTaken });
      } catch {}
    }, 400);
    return () => {
      stop = true;
      clearTimeout(id);
    };
  }, [typedEmailName, name]);
  const checked = check && check.for === typedEmailName ? check : null;
  // Made from the name and already taken: the first free one is used (typed by hand: the guard decides)
  const shownEmail = !typedEmailName ? "" : !emailTouched && checked && !checked.free ? checked.suggestion : typedEmailName + EMAIL_DOMAIN;
  const emailTaken = emailTouched && !!checked && !checked.free;
  // Another guard already has this name (checked while typing)
  const nameTaken = !!check && check.name.toLowerCase() === name.trim().toLowerCase() && check.nameTaken;
  // The email was made from the name but that one is taken: they get the next free one
  const gotAlternative = !emailTouched && !!checked && !checked.free;
  // Their photo (optional): a small square picture
  const [photo, setPhoto] = useState("");
  const [photoBusy, setPhotoBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const pickPhoto = async (file: File | undefined) => {
    if (!file) return;
    setPhotoBusy(true);
    setError(null);
    try {
      setPhoto(await squareAvatar(file));
    } catch {
      setError(t("Could not use this photo. Try another one."));
    }
    setPhotoBusy(false);
  };
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<{ name: string; email: string; pinSet: boolean } | null>(null);

  const save = async () => {
    setError(null);
    if (name.trim().length < 2) return setError(t("Enter the guard's name"));
    if (!/^[6-9]\d{9}$/.test(phone)) return setError(t("Enter a 10-digit mobile number"));
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(shownEmail.trim())) return setError(t("Enter a valid email"));
    if (emailTaken) return setError(t("This email is already used by another account"));
    if (nameTaken) return setError(t("A guard with this name already exists. Change the name a little (for example add an initial or surname)."));
    setBusy(true);
    try {
      const res = await addGuardByHead({ name, phone, rank, email: shownEmail.trim(), photo: photo || undefined });
      if ("error" in res) setError(t(res.error ?? "Could not add the guard. Please try again."));
      else setDone({ name: res.name, email: res.email, pinSet: res.pinSet });
    } catch (err) {
      setError(actionErrorMessage(err, t("Could not add the guard. Please try again.")));
    }
    setBusy(false);
  };

  return (
    <Modal open onClose={() => !busy && onClose()} title={t("Add security guard")} className="max-w-lg">
      {done ? (
        <div className="space-y-4">
          <div className="flex items-center gap-3 rounded-2xl border-2 border-emerald-500/40 bg-emerald-50 px-4 py-4">
            <CheckCircle2 className="h-8 w-8 shrink-0 text-emerald-600" aria-hidden="true" />
            <p className="text-lg font-bold text-emerald-800">{t("{name} can sign in now", { name: done.name })}</p>
          </div>
          <dl className="space-y-3 rounded-2xl border-[1.5px] border-zinc-700 bg-white px-4 py-4 text-base">
            <div>
              <dt className="text-sm font-semibold text-zinc-500">{t("Gate tablet")}</dt>
              <dd className="font-bold text-zinc-100">
                {done.pinSet ? t("Tap their name, then the PIN: first 4 digits of their mobile") : t("Set their PIN in Security Passwords")}
              </dd>
            </div>
            <div>
              <dt className="text-sm font-semibold text-zinc-500">{t("Sign-in name")}</dt>
              <dd className="break-all font-bold text-zinc-100">{done.email}</dd>
            </div>
            <div>
              <dt className="text-sm font-semibold text-zinc-500">{t("Password")}</dt>
              <dd className="font-bold text-zinc-100">{t("Their full 10-digit mobile number")}</dd>
            </div>
          </dl>
          <button type="button" onClick={onClose} className="h-14 w-full rounded-2xl bg-orange-600 text-lg font-bold text-white active:scale-[0.99]">
            {t("Done")}
          </button>
        </div>
      ) : (
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
        >
          {/* Photo (optional): tap to take or choose */}
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              aria-label={t("Add photo")}
              className="relative flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-dashed border-zinc-600 bg-zinc-950 text-zinc-500"
            >
              {photo ? (
                <img src={photo} alt="" className="h-full w-full object-cover" />
              ) : photoBusy ? (
                <Loader2 className="h-7 w-7 animate-spin" aria-hidden="true" />
              ) : (
                <Camera className="h-8 w-8" aria-hidden="true" />
              )}
            </button>
            <div className="min-w-0 space-y-1.5">
              <p className="text-base font-bold text-zinc-100">
                {t("Photo")} <span className="font-medium text-zinc-500">({t("optional")})</span>
              </p>
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => fileRef.current?.click()} className="h-10 rounded-xl bg-sky-600 px-4 text-sm font-bold text-white">
                  {photo ? t("Change photo") : t("Add photo")}
                </button>
                {photo && (
                  <button type="button" onClick={() => setPhoto("")} aria-label={t("Remove photo")} className="flex h-10 w-10 items-center justify-center rounded-xl border-[1.5px] border-zinc-600 bg-white text-zinc-300">
                    <X className="h-5 w-5" aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              capture="user"
              className="hidden"
              onChange={(e) => {
                void pickPhoto(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
          </div>
          <label className="block space-y-1.5">
            <span className="text-base font-bold text-zinc-100">{t("Name")}</span>
            <input className={cn(FIELD, nameTaken && "border-red-500 focus:border-red-500 focus:ring-red-500/15")} value={name} onChange={(e) => setName(e.target.value)} placeholder={t("e.g. K. Ramesh")} maxLength={80} autoCapitalize="words" required />
            {nameTaken && (
              <span className="block rounded-xl bg-red-50 px-3 py-2 text-sm font-semibold text-red-700">
                {t("A guard with this name already exists. Change the name a little (for example add an initial or surname).")}
              </span>
            )}
          </label>
          <label className="block space-y-1.5">
            <span className="text-base font-bold text-zinc-100">{t("Mobile number")}</span>
            <input
              className={cn(FIELD, "tabular-nums tracking-wide")}
              value={phone}
              onChange={(e) => setPhone(e.target.value.replace(/\D/g, "").slice(0, 10))}
              inputMode="numeric"
              placeholder="10 digits"
              required
            />
          </label>
          <label className="block space-y-1.5">
            <span className="flex items-center gap-2 text-base font-bold text-zinc-100">
              <Mail className="h-4 w-4 text-zinc-500" aria-hidden="true" /> {t("Email (sign-in)")}
            </span>
            {/* Only the name part is typed; @rcee.ac.in stays fixed at the end */}
            <span className="flex h-14 items-stretch overflow-hidden rounded-2xl border-[1.5px] border-zinc-700 bg-white focus-within:border-orange-500 focus-within:ring-4 focus-within:ring-orange-500/15">
              <input
                className="min-w-0 flex-1 bg-transparent px-4 text-lg font-semibold lowercase text-zinc-100 outline-none placeholder:font-normal placeholder:text-zinc-500"
                inputMode="email"
                autoCapitalize="none"
                autoComplete="off"
                spellCheck={false}
                value={typedEmailName}
                onChange={(e) => {
                  setEmailTouched(true);
                  setEmailName(cleanEmailName(e.target.value));
                }}
                placeholder={t("name")}
                required
              />
              <span className="flex shrink-0 items-center border-l-[1.5px] border-zinc-700 bg-zinc-950 px-3.5 text-base font-semibold text-zinc-400">{EMAIL_DOMAIN}</span>
            </span>
            {/* What they will sign in with: highlighted, and whether it is free */}
            {shownEmail && (
              <span
                className={cn(
                  "block space-y-1 rounded-xl border-[1.5px] px-3.5 py-2.5",
                  emailTaken ? "border-red-500/50 bg-red-50" : "border-emerald-500/50 bg-emerald-50"
                )}
              >
                <span className="block text-xs font-semibold uppercase tracking-wide text-zinc-500">{t("They will sign in with")}</span>
                <span className={cn("block break-all text-lg font-bold", emailTaken ? "text-red-700" : "text-emerald-800")}>{shownEmail}</span>
                {checked && (
                  <span className="block text-sm font-semibold">
                    {emailTaken ? (
                      <span className="text-red-700">
                        {t("Already used")} ·{" "}
                        <button type="button" className="font-bold text-sky-700 underline" onClick={() => setEmailName(checked.suggestion.replace(EMAIL_DOMAIN, ""))}>
                          {t("Use {email}", { email: checked.suggestion })}
                        </button>
                      </span>
                    ) : gotAlternative ? (
                      <span className="text-amber-700">{t("{email} is already used, so this one is given instead", { email: checked.for + EMAIL_DOMAIN })}</span>
                    ) : (
                      <span className="text-emerald-700">✓ {t("Available")}</span>
                    )}
                  </span>
                )}
              </span>
            )}
          </label>
          <fieldset className="space-y-1.5">
            <legend className="text-base font-bold text-zinc-100">{t("Rank")}</legend>
            <div className="grid grid-cols-4 gap-2">
              {RANKS.map((r) => (
                <button
                  key={r}
                  type="button"
                  aria-pressed={rank === r}
                  onClick={() => setRank(r)}
                  className={cn(
                    "h-12 rounded-xl border-[1.5px] text-base font-bold transition-colors",
                    rank === r ? "border-orange-600 bg-orange-600 text-white" : "border-zinc-700 bg-white text-zinc-300 hover:bg-zinc-950"
                  )}
                >
                  {r}
                </button>
              ))}
            </div>
          </fieldset>
          {/* How the guard signs in: two clear lines */}
          <div className="space-y-2 rounded-2xl border-[1.5px] border-sky-500/40 bg-sky-50 px-4 py-3">
            <p className="flex items-start gap-2.5 text-base text-zinc-100">
              <KeyRound className="mt-0.5 h-5 w-5 shrink-0 text-sky-700" aria-hidden="true" />
              <span>
                <span className="font-bold">{t("Gate tablet PIN")}:</span> {t("the first 4 digits of the mobile number")}
                {/^\d{4}/.test(phone) && <span className="ml-1.5 rounded-md bg-white px-1.5 font-bold tabular-nums text-sky-800">{phone.slice(0, 4)}</span>}
              </span>
            </p>
            <p className="flex items-start gap-2.5 text-base text-zinc-100">
              <Mail className="mt-0.5 h-5 w-5 shrink-0 text-sky-700" aria-hidden="true" />
              <span>
                <span className="font-bold">{t("Email password")}:</span> {t("the full 10-digit mobile number")}
              </span>
            </p>
            <p className="text-sm text-zinc-500">{t("The Admin is told.")}</p>
          </div>
          {error && (
            <p role="alert" className="rounded-2xl border-2 border-red-500/40 bg-red-50 px-4 py-3 text-base font-bold text-red-700">
              {error}
            </p>
          )}
          <button type="submit" disabled={busy} className="flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-orange-600 text-lg font-bold text-white disabled:opacity-70 active:scale-[0.99]">
            {busy ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> : <UserPlus className="h-5 w-5" aria-hidden="true" />}
            {busy ? t("Adding…") : t("Add guard")}
          </button>
        </form>
      )}
    </Modal>
  );
}
