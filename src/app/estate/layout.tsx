import { cookies } from "next/headers";
import { getRoleLine } from "@/lib/auth/titles";
import { DashboardLayout } from "@/components/dashboard/layout";
import { requireRole, avatarUrlFor } from "@/lib/auth/helpers";
import { logoutAction } from "@/server/actions/auth";
import { StoreHydrator } from "@/components/providers/store-hydrator";
import { LanguageProvider } from "@/components/providers/language-provider";
import { SecurityText } from "@/components/providers/security-text";
import { LANG_COOKIE, normalizeLang } from "@/lib/i18n";

/** Estate Manager area: checks the stock, labour and work-vehicle books and marks entries verified. */
export default async function EstateLayout({ children }: { children: React.ReactNode }) {
  const cookieStore = await cookies();
  const isCollapsed = cookieStore.get("gatepass_sidebar_collapsed")?.value === "true";

  const user = await requireRole("ESTATE_MANAGER", "CIVIL_ENGINEER", "CIVIL_SUPERVISOR");
  // Under "Gate Pass": their designation / role (e.g. "Head of Department · CSE")
  const roleTitle = await getRoleLine(user.profileId, user.role);

  const page = (
    <DashboardLayout
      defaultCollapsed={isCollapsed}
      role={user.role}
      userName={user.name}
      userEmail={user.email}
      onLogout={logoutAction}
      avatarUrl={avatarUrlFor(user)}
      roleTitle={roleTitle}
    >
      <StoreHydrator user={{ name: user.name, email: user.email, role: user.role, profileId: user.profileId }} />
      {children}
    </DashboardLayout>
  );
  if (user.role !== "CIVIL_SUPERVISOR") return page;
  // Civil Supervisor: simple screens like Security (larger text, English or Telugu)
  return (
    <LanguageProvider initialLang={normalizeLang(cookieStore.get(LANG_COOKIE)?.value)}>
      <SecurityText>{page}</SecurityText>
    </LanguageProvider>
  );
}
