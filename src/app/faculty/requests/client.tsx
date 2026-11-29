"use client";

import { useState } from "react";
import { Inbox } from "lucide-react";

import { MentorRequestsList } from "@/components/requests/mentor-request-card";
import { cn } from "@/lib/utils";

/** The mentor's Requests page: students' passes waiting for the mentor, then the ones already decided */
export function MentorRequestsClient() {
  const [tab, setTab] = useState<"PENDING" | "DONE">("PENDING");
  const [pending, setPending] = useState<number | null>(null);
  return (
    <div className="mx-auto max-w-4xl space-y-5 pb-28">
      <div className="flex items-center gap-3">
        <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-b from-[#ff6a55] to-[#d23420] text-white shadow-[0_8px_16px_-8px_rgba(207,62,37,0.7)]">
          <Inbox className="h-5 w-5" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <h1 className="text-2xl font-light tracking-tight text-zinc-100 sm:text-3xl">Requests</h1>
          <p className="text-sm font-medium text-zinc-400">Your mentees&apos; passes. Call the parents, then approve.</p>
        </div>
      </div>

      <div className="inline-flex max-w-full rounded-full border border-zinc-800 bg-zinc-950 p-1" role="tablist" aria-label="Requests">
        {(
          [
            { id: "PENDING", label: pending ? `To approve · ${pending}` : "To approve" },
            { id: "DONE", label: "Done" },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={cn(
              "min-h-11 whitespace-nowrap rounded-full px-5 text-sm font-semibold transition-colors",
              tab === t.id ? "bg-zinc-900 text-[#b4412c] shadow-card" : "text-zinc-500 hover:text-zinc-200"
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      <MentorRequestsList key={tab} tab={tab} onCount={setPending} />
    </div>
  );
}
