"use client";

import { useEffect } from "react";
import { SecurityLookContext } from "@/lib/ui/security-look";

/**
 * Larger text and the Security design on Security and Civil Supervisor screens
 * (see .security-text in globals.css and useSecurityLook).
 * The page itself sits inside this wrapper; popups are drawn at the end of
 * <body>, outside it, so <html> also gets the class while a Security page is
 * open (popups only open after the page is interactive, so this is in time).
 */
export function SecurityText({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    const root = document.documentElement;
    root.classList.add("security-text");
    return () => root.classList.remove("security-text");
  }, []);
  return (
    <SecurityLookContext.Provider value={true}>
      <div className="security-text contents">{children}</div>
    </SecurityLookContext.Provider>
  );
}
