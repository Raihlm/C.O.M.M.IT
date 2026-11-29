import type { Metadata } from "next";
import { SettingsView } from "@/components/features/settings/settings-view";

export const metadata: Metadata = { title: "Settings" };
// Rendered client-side once Firebase auth resolves, so navigations may wait for it.
export const instant = false;

export default function Page() {
  return <SettingsView />;
}
