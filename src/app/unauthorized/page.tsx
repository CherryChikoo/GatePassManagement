import { Shield } from "lucide-react";
import { AutoLeave } from "@/components/ui/auto-leave";
import { getAuthUser, getRoleDashboardPath } from "@/lib/auth/helpers";
import { redirect } from "next/navigation";

export default async function UnauthorizedPage() {
  const user = await getAuthUser();

  // If not logged in, redirect to login immediately
  if (!user) {
    redirect("/login");
  }

  return (
    <div className="min-h-[100dvh] bg-zinc-950 flex items-center justify-center p-4">
      <div className="max-w-md w-full rounded-3xl border border-zinc-800/80 bg-zinc-900 p-6 sm:p-8 text-center shadow-card animate-scale-in">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-red-500/10 text-red-400">
          <Shield className="h-6 w-6" />
        </span>
        <h1 className="mt-4 text-2xl font-light tracking-tight text-zinc-100">Access denied</h1>
        <p className="mt-2 text-sm text-zinc-500">You don&apos;t have permission to access this page.</p>
        <p className="mt-4 rounded-2xl bg-zinc-950 px-4 py-3 text-xs text-zinc-500 break-words">
          Signed in as <span className="font-medium text-zinc-200">{user.email}</span> ({user.role})
        </p>

        <div className="mt-6">
          {/* Signed out by itself after a short countdown. Security stays signed in: back to their own home instead */}
          <AutoLeave mode={user.role === "SECURITY" ? "home" : "signout"} home={getRoleDashboardPath(user.role)} />
        </div>
      </div>
    </div>
  );
}
