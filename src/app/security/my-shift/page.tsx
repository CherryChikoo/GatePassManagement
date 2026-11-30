import { redirect } from "next/navigation";

/** Shift details are no longer shown to guards (Head Security plans shifts and attendance in the Duty plan) */
export default function MyShiftPage() {
  redirect("/security/registers");
}
