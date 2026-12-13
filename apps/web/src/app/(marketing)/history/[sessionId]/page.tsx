import type { Metadata } from "next";
import { SessionHistoryThread } from "@/features/history/SessionHistoryThread";

export const metadata: Metadata = {
  title: "Chat History",
  robots: { index: false, follow: true },
};

interface PageProps {
  params: Promise<{ sessionId: string }>;
}

export default async function Page({ params }: PageProps) {
  const { sessionId } = await params;
  return <SessionHistoryThread sessionId={sessionId} />;
}
