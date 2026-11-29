"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

/**
 * "Passes" is one section: Requests (to decide) and Activity (what happened),
 * switched with the portal's sliding pill. Each is its own page, so the
 * address, Back and links keep working.
 */
/** Where the pill was on the last page (the two tabs are separate pages: the pill glides over from there) */
let lastAt: number | null = null;

export function PassesTabs({ base, requestsLabel = "Requests" }: { base: string; requestsLabel?: string }) {
  const path = usePathname() ?? "";
  const tabs = [
    { href: `${base}/requests`, label: requestsLabel },
    { href: `${base}/activity`, label: "Activity" },
  ];
  const at = Math.max(0, tabs.findIndex((t) => path === t.href || path.startsWith(t.href + "/")));
  // Drawn first where it was, then slides to this page's tab (and moves at once on a tap)
  const [shown, setShown] = useState(() => lastAt ?? at);
  useEffect(() => {
    const id = requestAnimationFrame(() => setShown(at));
    lastAt = at;
    return () => cancelAnimationFrame(id);
  }, [at]);
  return (
    <div className="mx-auto mb-5 flex w-full max-w-7xl">
      <nav
        aria-label="Passes"
        className="relative isolate grid w-full grid-cols-2 gap-1 rounded-full border border-orange-500/15 bg-white p-1 shadow-[inset_0_1px_2px_rgba(16,24,40,0.06)] sm:w-[320px]"
      >
        <span
          aria-hidden="true"
          className="pointer-events-none absolute bottom-1 left-1 top-1 -z-10 w-[calc((100%-12px)/2)] rounded-full bg-gradient-to-b from-[#ff6a55] to-[#d23420] shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_8px_18px_-10px_rgba(210,52,32,0.7)] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
          style={{ transform: `translateX(calc(${shown} * (100% + 4px)))` }}
        />
        {tabs.map((t, i) => (
          <Link
            key={t.href}
            href={t.href}
            prefetch
            aria-current={i === at ? "page" : undefined}
            onClick={() => {
              setShown(i);
              lastAt = i;
            }}
            className={cn("flex h-10 items-center justify-center rounded-full text-sm font-semibold transition-colors", i === shown ? "text-white" : "text-zinc-400 hover:text-zinc-100")}
          >
            {t.label}
          </Link>
        ))}
      </nav>
    </div>
  );
}
