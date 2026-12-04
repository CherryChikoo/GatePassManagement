import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Soft placeholder rows for a list's very first load (no spinner). */
export function TableRowsSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div className="divide-y divide-zinc-800" aria-hidden="true">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex items-center gap-4 px-5 py-4 sm:px-6">
          <div className="h-10 w-10 shrink-0 animate-pulse rounded-full bg-zinc-800/80 motion-reduce:animate-none" />
          <div className="min-w-0 flex-1 space-y-2">
            <div className="h-3.5 w-1/3 animate-pulse rounded-full bg-zinc-800/80 motion-reduce:animate-none" />
            <div className="h-3 w-1/2 animate-pulse rounded-full bg-zinc-800/60 motion-reduce:animate-none" />
          </div>
          <div className="hidden h-7 w-20 animate-pulse rounded-full bg-zinc-800/70 motion-reduce:animate-none sm:block" />
        </div>
      ))}
    </div>
  );
}

/**
 * Wraps a table / list. While `busy`, a soft white translucent veil fades in over the
 * rows already on screen (no spinner, no layout change). With nothing to show yet
 * (`empty`), soft skeleton rows stand in for the rows on the first load.
 */
export function TableFade({ busy, empty = false, className, children }: { busy: boolean; empty?: boolean; className?: string; children: ReactNode }) {
  const first = busy && empty;
  return (
    <div className={cn("relative", className)} aria-busy={busy}>
      {first ? <TableRowsSkeleton /> : children}
      <div
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute inset-0 z-10 rounded-[inherit] bg-white/60 transition-opacity duration-200 ease-out motion-reduce:transition-none",
          busy && !first ? "pointer-events-auto opacity-100" : "opacity-0"
        )}
      />
    </div>
  );
}
