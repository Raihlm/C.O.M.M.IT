import type { Metadata } from "next";
import { CoachView } from "@/components/features/coach/coach-view";

export const metadata: Metadata = { title: "AI Coach" };
// Rendered client-side once Firebase auth resolves, so navigations may wait for it.
export const instant = false;

export default function Page() {
  return <CoachView />;
}
