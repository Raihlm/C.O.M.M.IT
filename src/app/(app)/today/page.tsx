import type { Metadata } from "next";
import { TodayView } from "@/components/features/today/today-view";

export const metadata: Metadata = { title: "Today" };
// Rendered client-side once Firebase auth resolves, so navigations may wait for it.
export const instant = false;

export default function Page() {
  return <TodayView />;
}
