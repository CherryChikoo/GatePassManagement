"use client";

import { useEffect, useState } from "react";
import { CheckCircle2 } from "lucide-react";

const LEAVE_MS = 220;

/**
 * A "done" message right where the person is working (e.g. above the search box): a clear green
 * strip that slides in, and slides and folds away when `message` goes back to null (the page's
 * own timer clears it). Nothing is drawn while there is no message.
 */
export function InlineNotice({ message }: { message: string | null | undefined }) {
  const [shown, setShown] = useState<string | null>(message || null);
  const [leaving, setLeaving] = useState(false);
  // A new message: shown at once (also replacing one that is leaving)
  if (message && (message !== shown || leaving)) {
    setShown(message);
    setLeaving(false);
  }
  // Cleared: slides away first
  if (!message && shown && !leaving) setLeaving(true);
  useEffect(() => {
    if (!leaving) return;
    const id = setTimeout(() => {
      setShown(null);
      setLeaving(false);
    }, LEAVE_MS);
    return () => clearTimeout(id);
  }, [leaving]);

  if (!shown) return null;
  return (
    <div
      role="status"
      data-keep=""
      className={`grid transition-[grid-template-rows,opacity] duration-200 ease-out ${leaving ? "grid-rows-[0fr] opacity-0" : "grid-rows-[1fr] opacity-100"}`}
    >
      <div className="min-h-0 overflow-hidden">
        <div
          key={shown}
          className="flex items-center gap-3 rounded-2xl border-[1.5px] border-emerald-500/70 bg-emerald-50 px-3.5 py-3 shadow-[0_10px_24px_-16px_rgba(5,150,105,0.6)] animate-[toastDown_260ms_cubic-bezier(0.22,1,0.36,1)]"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-b from-[#34d399] to-[#059669] text-white shadow-[0_6px_14px_-8px_rgba(5,150,105,0.7)]">
            <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
          </span>
          <p className="min-w-0 flex-1 break-words text-base font-bold leading-snug text-emerald-900">{shown}</p>
        </div>
      </div>
    </div>
  );
}
