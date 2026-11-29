"use client";

import { createContext, useContext } from "react";
import { usePathname } from "next/navigation";

/**
 * Screens inside <SecurityText> (Security, and the Civil Supervisor) use the
 * Security design. Set by SecurityText; reaches pop-ups too (React context
 * crosses portals).
 */
export const SecurityLookContext = createContext(false);

/**
 * True on Security screens and the Civil Supervisor's screens. Their bigger,
 * bolder design (page buttons, solid popups, card rows…) stays there; every
 * other login keeps the portal look.
 */
export function useSecurityLook(): boolean {
  const inside = useContext(SecurityLookContext);
  const path = usePathname() ?? "";
  return inside || path.startsWith("/security");
}
