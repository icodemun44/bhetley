import type { Metadata } from "next";
import { AccountSettingsPage } from "@/features/account/AccountSettingsPage";

export const metadata: Metadata = {
  title: "Account settings",
  description: "Manage your Bhetly account.",
  robots: { index: false, follow: true },
};

export default function Page() {
  return <AccountSettingsPage />;
}
