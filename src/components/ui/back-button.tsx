"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { cn } from "@/lib/utils";

interface BackButtonProps {
  href: string;
  label?: string;
  className?: string;
}

/** "Back to …" as a small white pill with a coral arrow (matches the portal's breadcrumb pill) */
export function BackButton({ href, label = "Back to Dashboard", className }: BackButtonProps) {
  return (
    <Link
      href={href}
      className={cn(
        "group inline-flex h-10 max-w-full items-center gap-2 rounded-full border border-zinc-800/80 bg-zinc-900 py-1 pl-1 pr-4 text-sm font-semibold text-zinc-100 shadow-card transition-[border-color,transform] duration-200 hover:border-orange-500/40 active:scale-[0.98]",
        className
      )}
    >
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-orange-50 text-[#b4412c] ring-1 ring-inset ring-orange-200 transition-transform duration-200 group-hover:-translate-x-0.5">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
      </span>
      <span className="truncate">{label}</span>
    </Link>
  );
}
