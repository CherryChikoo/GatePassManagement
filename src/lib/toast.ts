/** Small notices at the bottom of the screen, shown by <AppToast /> (root layout) */
export const TOAST_EVENT = "gatepass:toast";

export type ToastDetail = {
  /** A notice with the same id replaces the one showing */
  id: string;
  /** English text; translated when shown */
  message: string;
  tone?: "info" | "error";
  /** Coral button on the notice */
  actionLabel?: string;
  onAction?: () => void;
  /** Disappears by itself after this long (0 / left out: stays until dismissed) */
  durationMs?: number;
};

export function showToast(detail: ToastDetail) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent<ToastDetail>(TOAST_EVENT, { detail }));
}
