"use client";

import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

const TONES = {
  amber: {
    card: "bg-gradient-to-r from-amber-50 to-white border-amber-500/25",
    icon: "from-[#fbbf24] to-[#d97706] shadow-[0_8px_16px_-8px_rgba(217,119,6,0.7)] [--pulse:rgba(217,119,6,0.45)]",
    text: "text-amber-700",
    pill: "border-amber-500/40 text-amber-700",
    ring: "focus-visible:ring-amber-500/50",
  },
  red: {
    card: "bg-gradient-to-r from-red-50 to-white border-red-500/25",
    icon: "from-[#ff6b5e] to-[#d92d20] shadow-[0_8px_16px_-8px_rgba(217,45,32,0.7)] [--pulse:rgba(217,45,32,0.45)]",
    text: "text-red-600",
    pill: "border-red-500/40 text-red-600",
    ring: "focus-visible:ring-red-500/50",
  },
} as const;

type Props = {
  tone: "amber" | "red";
  icon: React.ReactNode;
  count: number;
  /** What the count is about, after the number: "coolie records not verified" (already translated) */
  title: string;
  /** Small grey second line: "From earlier days" (already translated) */
  detail?: string;
  /** The pill's label (already translated), e.g. "Review" */
  action: string;
  onClick?: () => void;
  href?: string;
};

/** One premium alert tile for the estate screens: tinted card, glowing icon, one bold line, a Review pill. Whole tile taps. */
export function ReminderTile({ tone, icon, count, title, detail, action, onClick, href }: Props) {
  const c = TONES[tone];
  const cls = cn(
    "group relative flex min-h-[76px] w-full min-w-0 items-center gap-3 overflow-hidden rounded-2xl border py-3 pl-3.5 pr-3 text-left shadow-[0_10px_24px_-18px_rgba(16,24,40,0.35)] outline-none transition-transform duration-200 focus-visible:ring-2 active:scale-[0.99]",
    c.card,
    c.ring
  );
  const body = (
    <>
      <span className={cn("reminder-pulse flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-b text-white [&>svg]:h-5 [&>svg]:w-5", c.icon)}>{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block break-words text-base font-semibold leading-snug text-zinc-100">
          <span className={cn("mr-1.5 text-2xl font-bold tabular-nums", c.text)}>{count > 99 ? "99+" : count}</span>
          {title}
        </span>
        {detail && <span className="mt-0.5 block text-[13px] font-medium text-zinc-500">{detail}</span>}
      </span>
      <span className={cn("inline-flex h-11 shrink-0 items-center gap-1 rounded-full border bg-white px-3 text-[15px] font-semibold sm:px-4", c.pill)}>
        <span className="hidden sm:inline">{action}</span>
        <ChevronRight className="h-5 w-5 transition-transform duration-200 group-hover:translate-x-0.5" aria-hidden="true" />
        <span className="sr-only sm:hidden">{action}</span>
      </span>
    </>
  );
  return href ? (
    <Link href={href} className={cls}>
      {body}
    </Link>
  ) : (
    <button type="button" onClick={onClick} className={cls}>
      {body}
    </button>
  );
}
