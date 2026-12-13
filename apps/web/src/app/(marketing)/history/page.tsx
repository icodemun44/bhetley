import type { Metadata } from "next";
import { SessionHistoryPage } from "@/features/history/SessionHistoryPage";

export const metadata: Metadata = {
  title: "Chat History",
  robots: { index: false, follow: true },
};

export default function Page() {
  return <SessionHistoryPage />;
}
