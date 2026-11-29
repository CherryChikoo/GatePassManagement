/** Rules for choosing a first own password (shared by the page and /api/auth/set-password) */
export const MIN_PASSWORD_LENGTH = 8;
export const MAX_PASSWORD_LENGTH = 72;

/**
 * Returns the message to show, or null when the password is acceptable.
 * The starting passwords are never written here (this code is public): Supabase
 * itself refuses a new password equal to the current one (see the route).
 */
export function passwordProblem(password: string): string | null {
  if (password.length < MIN_PASSWORD_LENGTH) return "Password must be at least 8 characters";
  if (password.length > MAX_PASSWORD_LENGTH) return "Password must be at most 72 characters";
  return null;
}
