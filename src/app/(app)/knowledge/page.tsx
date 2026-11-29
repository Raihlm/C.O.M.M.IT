import type { Metadata } from "next";
import { KnowledgeView } from "@/components/features/knowledge/knowledge-view";

export const metadata: Metadata = { title: "Knowledge" };
// Rendered client-side once Firebase auth resolves, so navigations may wait for it.
export const instant = false;

export default function Page() {
  return <KnowledgeView />;
}
