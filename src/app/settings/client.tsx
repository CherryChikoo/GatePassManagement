"use client";
import { useT } from "@/components/providers/language-provider";
import { actionErrorMessage } from "@/lib/deployment";

import { useEffect, useRef, useState } from "react";
import { showToast } from "@/lib/toast";
import { useSecurityLook } from "@/lib/ui/security-look";
import { useRouter } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { removeMyAvatar, updateMyAvatar, updateProfileSettings } from "@/server/actions/settings";
import { squareAvatar } from "@/lib/images/compress-photo";
import { TopLoadingBar } from "@/components/ui/top-loading-bar";
import { GoBackButton } from "@/components/ui/go-back-button";
import {
  Camera,
  Loader2,
  Trash2,
  User,
  Mail,
  Lock,
  Save,
  Phone,
  Building2,
  Briefcase,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
  Eye,
  EyeOff,
} from "lucide-react";
import { NotificationSettings } from "@/components/notifications/notification-settings";
import { Part } from "@/components/users/form-part";
import { DepartmentSelect } from "@/components/ui/department-select";
import { ParentsCard } from "./parents-card";
import { OtherDevicesCard } from "./other-devices-card";
import { ChangeMyPinCard } from "@/components/registers/gate-tablet-panel";
import { Banner } from "@/components/ui/banner";

interface Props {
  user: {
    name: string;
    email: string;
    role: string;
    phone?: string;
    department?: string;
    designation?: string;
    employeeId?: string;
    parents?: Record<string, string | null>;
  };
  /** Current profile photo (versioned URL), or null */
  avatarUrl?: string | null;
}

/** A password box that can be shown to check what was typed */
function SecretField({
  id,
  label,
  value,
  onChange,
  autoComplete,
  placeholder,
  invalid = false,
  note,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  autoComplete: string;
  placeholder?: string;
  invalid?: boolean;
  note?: string;
}) {
  const t = useT();
  const [show, setShow] = useState(false);
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="field-label mb-1.5 block text-sm font-medium text-zinc-300">
        {label}
      </label>
      <div className="relative">
        <Lock className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" aria-hidden="true" />
        <input
          id={id}
          type={show ? "text" : "password"}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          autoComplete={autoComplete}
          placeholder={placeholder}
          maxLength={72}
          aria-invalid={invalid || undefined}
          className={`field-box h-12 w-full rounded-2xl border bg-zinc-900 pl-11 pr-12 text-base text-zinc-100 placeholder:text-zinc-500 outline-none transition-colors focus:ring-4 sm:text-sm ${
            invalid ? "border-red-400 focus:border-red-500 focus:ring-red-500/10" : "border-zinc-800 hover:border-zinc-700 focus:border-orange-500/50 focus:ring-orange-500/10"
          }`}
        />
        <button
          type="button"
          onClick={() => setShow((v) => !v)}
          aria-label={show ? t("Hide password") : t("Show password")}
          className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-full p-2.5 text-zinc-500 hover:bg-zinc-950 hover:text-zinc-200"
        >
          {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </div>
      {note && <p className={`mt-1.5 text-xs font-semibold ${invalid ? "text-red-600" : "text-emerald-600"}`}>{note}</p>}
    </div>
  );
}

export function SettingsClient({ user, avatarUrl = null }: Props) {
  const t = useT();
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Every login except Security: a problem floats at the top (red) and the page glides to the box to fix
  const security = useSecurityLook();
  useEffect(() => {
    if (!error || security) return;
    showToast({ id: "settings-error", message: t(error), tone: "error", place: "top", durationMs: 6000 });
    const pick = /current password|ప్రస్తుత/i.test(error)
      ? "#settings-current-password"
      : /match|సరిపోల/i.test(error)
        ? "#settings-confirm-password"
        : /password|పాస్‌వర్డ్/i.test(error)
          ? "#settings-new-password"
          : /phone|ఫోన్/i.test(error)
            ? "input[name=phone]"
            : /email|ఈమెయిల్/i.test(error)
              ? "input[name=email]"
              : /employee/i.test(error)
                ? "input[name=employeeId]"
                : /department|విభాగ/i.test(error)
                  ? "[name=department], button[role=combobox]"
                  : /name|పేరు/i.test(error)
                    ? "input[name=name]"
                    : null;
    const el = pick ? document.querySelector<HTMLElement>(pick) : null;
    if (!el) return;
    el.scrollIntoView({ behavior: "smooth", block: "center" });
    setTimeout(() => el.focus({ preventScroll: true }), 350);
    // A short red ring on the box that needs fixing
    el.classList.add("ring-4", "ring-red-500/25", "border-red-400");
    const off = setTimeout(() => el.classList.remove("ring-4", "ring-red-500/25", "border-red-400"), 2600);
    return () => clearTimeout(off);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [error, security]);
  const [success, setSuccess] = useState<string | null>(null);

  // Profile photo: shown at once from the picked file while it uploads
  const photoInput = useRef<HTMLInputElement>(null);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [photoRemoved, setPhotoRemoved] = useState(false);
  const shownPhoto = photoPreview ?? (photoRemoved ? null : avatarUrl);

  async function handlePhotoPicked(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setError(null);
    setSuccess(null);
    setPhotoBusy(true);
    try {
      const data = await squareAvatar(file);
      setPhotoPreview(data);
      const result = await updateMyAvatar(data);
      if (result?.error) {
        setPhotoPreview(null);
        setError(t(result.error));
      } else {
        setPhotoRemoved(false);
        setSuccess(t("Profile photo updated."));
        router.refresh();
      }
    } catch (err: any) {
      setPhotoPreview(null);
      setError(actionErrorMessage(err, t("Could not save the photo. Please try again.")));
    } finally {
      setPhotoBusy(false);
    }
  }

  async function handlePhotoRemove() {
    setError(null);
    setSuccess(null);
    setPhotoBusy(true);
    try {
      const result = await removeMyAvatar();
      if (result?.error) {
        setError(t(result.error));
      } else {
        setPhotoPreview(null);
        setPhotoRemoved(true);
        setSuccess(t("Profile photo removed."));
        router.refresh();
      }
    } catch (err: any) {
      setError(actionErrorMessage(err, t("Failed to update settings")));
    } finally {
      setPhotoBusy(false);
    }
  }

  // Controlled form state
  const [name, setName] = useState(user.name || "");
  const [phone, setPhone] = useState(user.phone || "");
  // Admins set their own designation (shown under "Gate Pass")
  const [adminDesignation, setAdminDesignation] = useState(user.designation || "");
  const department = user.department || "";
  const designation = user.designation || "";
  // Work details: their own to change (faculty, HODs, Deans, Director)
  const [workDept, setWorkDept] = useState(department);
  const [workDesignation, setWorkDesignation] = useState(designation);
  // Directors, Deans and HODs manage their own email and Employee ID (designation: Main Admin only)
  const selfManaged = ["DIRECTOR", "DEAN", "FACULTY_ADMIN", "FACULTY"].includes(user.role);
  const [email, setEmail] = useState(user.email || "");
  const [employeeId, setEmployeeId] = useState(user.employeeId || "");
  const emailChanged = selfManaged && email.trim().toLowerCase() !== (user.email || "").toLowerCase();
  const [currentPassword, setCurrentPassword] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const mismatch = !!confirmPassword && confirmPassword !== password;

  const isFacultyOrHod = ["FACULTY", "FACULTY_ADMIN", "DIRECTOR", "DEAN"].includes(user.role);
  // Security guards only keep their name and phone up to date here (login details are managed by the admin)
  const nameAndPhoneOnly = user.role === "SECURITY";
  // Students' passwords are set by their HOD, warden or the admin
  // Everyone except Security (they use a PIN at the gate) can change their own password any time
  const canChangePassword = !nameAndPhoneOnly;

  const roleLabelMap: Record<string, { title: string; color: string }> = {
    DIRECTOR: {
      title: "Campus Director",
      color: "bg-orange-500/10 text-orange-400 border-orange-500/20",
    },
    DEAN: {
      title: "Dean",
      color: "bg-orange-500/10 text-orange-400 border-orange-500/20",
    },
    FACULTY_ADMIN: {
      title: "Head of Department (HOD)",
      color: "bg-orange-500/10 text-orange-400 border-orange-500/20",
    },
    FACULTY: {
      title: "Faculty Incharge",
      color: "bg-orange-500/10 text-orange-400 border-orange-500/20",
    },
    ADMIN: {
      title: "System Administrator",
      color: "bg-orange-500/10 text-orange-400 border-orange-500/20",
    },
    WARDEN: {
      title: "Hostel Warden",
      color: "bg-orange-500/10 text-orange-400 border-orange-500/20",
    },
    SECURITY: {
      title: "Security Staff",
      color: "bg-orange-500/10 text-orange-400 border-orange-500/20",
    },
    STUDENT: {
      title: "Student",
      color: "bg-orange-500/10 text-orange-400 border-orange-500/20",
    },
  };

  const currentRoleInfo = roleLabelMap[user.role] || {
    title: user.role,
    color: "bg-zinc-950 text-zinc-300 border-zinc-800",
  };

  async function handleUpdate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    // Nothing typed differently: say so instead of saving the same details again
    const changed =
      !!password ||
      name.trim() !== (user.name || "").trim() ||
      phone.trim() !== (user.phone || "").trim() ||
      (user.role === "ADMIN" && adminDesignation.trim() !== (user.designation || "").trim()) ||
      (selfManaged &&
        (email.trim() !== (user.email || "").trim() ||
          employeeId.trim() !== (user.employeeId || "").trim() ||
          workDept.trim() !== department.trim() ||
          workDesignation.trim() !== designation.trim()));
    if (!changed) {
      setError(t("Nothing has changed."));
      return;
    }
    setLoading(true);

    const formData = new FormData();
    formData.append("name", name);
    formData.append("phone", phone);
    if (user.role === "ADMIN") formData.append("designation", adminDesignation.trim());
    if (selfManaged) {
      formData.append("department", workDept.trim());
      formData.append("designation", workDesignation.trim());
      formData.append("email", email.trim());
      formData.append("employeeId", employeeId.trim());
    }
    if (password) {
      if (!currentPassword) {
        setError(t("Enter your current password first"));
        return;
      }
      if (password.length < 8) {
        setError(t("New password must be at least 8 characters"));
        return;
      }
      if (password !== confirmPassword) {
        setError(t("The two new passwords do not match"));
        return;
      }
      if (password === currentPassword) {
        setError(t("Choose a new password different from your current one"));
        return;
      }
    }
    if (password || emailChanged) {
      formData.append("currentPassword", currentPassword);
      if (password) formData.append("password", password);
    }

    try {
      const result = await updateProfileSettings(formData);

      if (result?.error) {
        setError(result.error);
      } else {
        const pwChanged = !!(result as { passwordChanged?: boolean })?.passwordChanged;
        setSuccess(pwChanged ? t("Password changed") : t("Profile settings updated."));
        if (pwChanged) window.dispatchEvent(new Event("gp-password-changed"));
        setPassword("");
        setConfirmPassword("");
        setCurrentPassword("");
        // Refresh server components and sidebar to show updated profile details
        router.refresh();
      }
    } catch (err: any) {
      setError(actionErrorMessage(err, t("Failed to update settings")));
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <TopLoadingBar active={loading} />

      <div className="mx-auto max-w-6xl space-y-6 pb-16">
        {user.role === "STUDENT" && <GoBackButton href="/student" />}
        {/* Security: back to the tab they came from */}
        {user.role === "SECURITY" && <GoBackButton />}
        <div>
          <h1 className="text-2xl sm:text-3xl font-light tracking-tight text-zinc-100">{t("Account Settings")}</h1>
        </div>

        {/* Who is signed in */}
        <div className="flex items-center gap-4 rounded-3xl border border-zinc-800/80 bg-zinc-900 p-5 sm:p-6 shadow-card">
          <button
            type="button"
            onClick={() => photoInput.current?.click()}
            disabled={photoBusy}
            aria-label={t("Change photo")}
            className="group relative h-16 w-16 shrink-0 rounded-full disabled:cursor-wait"
          >
            {shownPhoto ? (
               
              <img src={shownPhoto} alt="" className="h-16 w-16 rounded-full object-cover ring-2 ring-orange-500/30" />
            ) : (
              <span className="flex h-16 w-16 items-center justify-center rounded-full bg-orange-500/10 text-2xl font-semibold text-orange-400">
                {(user.name || "?").charAt(0).toUpperCase()}
              </span>
            )}
            <span className="absolute -bottom-0.5 -right-0.5 flex h-7 w-7 items-center justify-center rounded-full border-2 border-zinc-900 bg-orange-500 text-white shadow">
              {photoBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Camera className="h-3.5 w-3.5" />}
            </span>
          </button>
          <input ref={photoInput} type="file" accept="image/*" className="hidden" onChange={handlePhotoPicked} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-lg font-medium text-zinc-100">{user.name}</p>
            <p className="truncate text-sm text-zinc-500">{user.email}</p>
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1">
              <button
                type="button"
                onClick={() => photoInput.current?.click()}
                disabled={photoBusy}
                className="text-xs font-medium text-orange-400 hover:text-orange-300 disabled:opacity-50"
              >
                {shownPhoto ? t("Change photo") : t("Add photo")}
              </button>
              {shownPhoto && (
                <button
                  type="button"
                  onClick={handlePhotoRemove}
                  disabled={photoBusy}
                  className="inline-flex items-center gap-1 text-xs font-medium text-zinc-500 hover:text-red-400 disabled:opacity-50"
                >
                  <Trash2 className="h-3 w-3" />
                  {t("Remove photo")}
                </button>
              )}
            </div>
          </div>
          <span className={`hidden sm:inline-flex shrink-0 text-xs font-medium px-3 py-1 rounded-full border ${currentRoleInfo.color}`}>
            {t(currentRoleInfo.title)}
          </span>
        </div>

        <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <Card>
          <CardHeader className="border-b border-zinc-800/80 pb-4">
            <CardTitle className="text-base font-medium flex items-center gap-2 text-zinc-100">
              <span className="icon-tile flex h-8 w-8 items-center justify-center rounded-full">
                <User className="h-4 w-4" />
              </span>
              {t("Profile Details")}
              <span className={`sm:hidden ml-auto text-[11px] font-medium px-2.5 py-0.5 rounded-full border ${currentRoleInfo.color}`}>
                {t(currentRoleInfo.title)}
              </span>
            </CardTitle>
          </CardHeader>
          <CardContent className="p-5 sm:p-6">
            <form onSubmit={handleUpdate} className="space-y-6">
              {error && security && (
                <div role="alert" className="flex items-center gap-2.5 rounded-2xl border border-red-500/25 bg-white px-4 py-3 text-sm font-semibold text-red-600 shadow-[0_10px_24px_-18px_rgba(217,45,32,0.55)]">
                  <AlertCircle className="h-4 w-4 shrink-0 text-red-400" />
                  <span>{t(error)}</span>
                </div>
              )}
              {success && (
                <div className="flex items-center gap-2.5 rounded-2xl border border-emerald-500/25 bg-white px-4 py-3 text-sm font-semibold text-emerald-700 shadow-[0_10px_24px_-18px_rgba(5,150,105,0.45)]">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                  <span>{success}</span>
                </div>
              )}

              {/* The same numbered sections as the Admin's add / edit person windows */}
              <div className="space-y-4">
                <Part no={1} title={t("Personal")} hint={t("Your name and contact")}>
                  <Input
                    label={t("Full Name")}
                    name="name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder={t("Enter full name")}
                    required
                    icon={<User className="h-4 w-4" />}
                  />
                  <Input
                    label={t("Phone Number")}
                    name="phone"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder={t("e.g. +91 9876543210")}
                    icon={<Phone className="h-4 w-4" />}
                  />
                  {/* Login email — not shown to Security (name & phone only) */}
                  {!nameAndPhoneOnly && (
                    <Input
                      label={t("Email Address")}
                      name="email"
                      type="email"
                      value={selfManaged ? email : user.email}
                      onChange={selfManaged ? (e) => setEmail(e.target.value) : undefined}
                      disabled={!selfManaged}
                      required={selfManaged}
                      icon={<Mail className="h-4 w-4" />}
                      wrapperClassName={user.role === "ADMIN" ? undefined : "sm:col-span-2"}
                    />
                  )}
                  {user.role === "ADMIN" && (
                    <Input
                      label="Designation"
                      name="designation"
                      value={adminDesignation}
                      onChange={(e) => setAdminDesignation(e.target.value)}
                      maxLength={100}
                      placeholder="e.g. System Administrator, Principal's Office"
                      icon={<Briefcase className="h-4 w-4" />}
                    />
                  )}
                </Part>

                {isFacultyOrHod && (
                  <Part no={2} title={t("Work")} hint={t("Your department and designation")}>
                    <div className="min-w-0">
                      <label className="field-label mb-1.5 block text-sm font-medium text-zinc-300">{t("Department")}</label>
                      <DepartmentSelect name="department" value={workDept} onChange={setWorkDept} required allowOther />
                    </div>
                    <Input
                      label={user.role === "DIRECTOR" ? "Title" : "Designation"}
                      name="designation"
                      value={workDesignation}
                      onChange={(e) => setWorkDesignation(e.target.value)}
                      maxLength={100}
                      icon={<Briefcase className="h-4 w-4" />}
                    />
                    {selfManaged && (
                      <Input
                        label="Employee ID"
                        name="employeeId"
                        value={employeeId}
                        onChange={(e) => setEmployeeId(e.target.value)}
                        maxLength={50}
                        icon={<Briefcase className="h-4 w-4" />}
                      />
                    )}
                  </Part>
                )}

                {canChangePassword && (
                  <Part no={isFacultyOrHod ? 3 : 2} title={t("Password")} hint={t("Leave blank to keep it")}>
                    {/* 1. current  2. new  3. new again — each can be shown to check what was typed */}
                    <SecretField
                      id="settings-current-password"
                      label={t("Current Password")}
                      value={currentPassword}
                      onChange={setCurrentPassword}
                      autoComplete="current-password"
                      placeholder={emailChanged && !password ? t("Required to change your email") : t("Your password now")}
                    />
                    <SecretField
                      id="settings-new-password"
                      label={t("New Password")}
                      value={password}
                      onChange={setPassword}
                      autoComplete="new-password"
                      placeholder={t("At least 8 characters")}
                    />
                    {password && (
                      <SecretField
                        id="settings-confirm-password"
                        label={t("Confirm New Password")}
                        value={confirmPassword}
                        onChange={setConfirmPassword}
                        autoComplete="new-password"
                        placeholder={t("Type the new password again")}
                        invalid={mismatch}
                        note={mismatch ? t("The two new passwords do not match") : confirmPassword ? t("Both match") : undefined}
                      />
                    )}
                  </Part>
                )}
              </div>

              {/* Where the eyes are after pressing Save */}
              {(success || (error && security)) && (
                <Banner tone={error ? "error" : "success"} float={!error} onClose={() => (error ? setError(null) : setSuccess(null))} className="mt-4">
                  {error ? t(error) : success}
                </Banner>
              )}
              <div className="flex justify-end pt-5 border-t border-zinc-800/80 mt-6">
                <Button
                  type="submit"
                  disabled={loading}
                  className="w-full sm:w-auto sm:px-8"
                >
                  <Save className="h-4 w-4" />
                  {loading ? t("Saving Changes...") : t("Save Changes")}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
        <div className="space-y-6">
          {user.role === "STUDENT" && <ParentsCard saved={user.parents ?? {}} ownPhone={user.phone} />}
          {/* Head Security: this gate's tablets and guard PINs (shows nothing for other guards) */}
          {user.role === "SECURITY" && <ChangeMyPinCard />}
          <NotificationSettings role={user.role} />
          {user.role !== "SECURITY" && <OtherDevicesCard />}
        </div>
        </div>
      </div>
    </>
  );
}
