import type { Metadata } from "next";
import { FinanceView } from "@/components/features/finance/finance-view";

export const metadata: Metadata = { title: "Finance" };
// Rendered client-side once Firebase auth resolves, so navigations may wait for it.
export const instant = false;

export default function Page() {
  return <FinanceView />;
}
