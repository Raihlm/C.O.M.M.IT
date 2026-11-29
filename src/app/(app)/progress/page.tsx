import type { Metadata } from "next";
import { ProgressView } from "@/components/features/progress/progress-view";

export const metadata: Metadata = { title: "Progress" };
// Rendered client-side once Firebase auth resolves, so navigations may wait for it.
export const instant = false;

export default function Page() {
  return <ProgressView />;
}
