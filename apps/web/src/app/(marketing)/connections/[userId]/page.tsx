import type { Metadata } from "next";
import { DirectMessageThread } from "@/features/social/DirectMessageThread";

export const metadata: Metadata = {
  title: "Messages",
  robots: { index: false, follow: true },
};

interface PageProps {
  params: Promise<{ userId: string }>;
}

export default async function Page({ params }: PageProps) {
  const { userId } = await params;
  return <DirectMessageThread userId={userId} />;
}
