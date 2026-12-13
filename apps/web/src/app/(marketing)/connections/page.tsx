import type { Metadata } from "next";
import { ConnectionsPage } from "@/features/social/ConnectionsPage";

export const metadata: Metadata = {
  title: "Connections",
  robots: { index: false, follow: true },
};

export default function Page() {
  return <ConnectionsPage />;
}
