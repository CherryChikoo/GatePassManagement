import { redirect } from "next/navigation";

/** Activity is now the History side of Passes. */
export default async function ActivityRedirect({
  searchParams,
}: {
  searchParams: Promise<{ date?: string }>;
}) {
  const { date } = await searchParams;
  redirect(`/supervisor/requests?view=history${date ? `&date=${encodeURIComponent(date)}` : ""}`);
}
