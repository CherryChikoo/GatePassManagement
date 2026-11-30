/**
 * Meetings at the gate (client side). The host marks "Meeting completed";
 * Security sees it, and without it is warned before marking the exit.
 */

/** A server message on screen in the guard's language */
export function visitExitMessage(t: (s: string, v?: Record<string, string | number>) => string, res: { error?: string }): string {
  return t(res.error ?? "Could not mark the exit");
}

/** How a finished meeting ended (exit_method also holds older CODE / OVERRIDE rows) */
export function exitedWithoutHost(exitMethod: string | null | undefined): boolean {
  return exitMethod === "NO_CONFIRMATION" || exitMethod === "OVERRIDE";
}
