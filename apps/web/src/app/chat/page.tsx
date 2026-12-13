import type { Metadata } from "next";
import { ChatExperience } from "@/features/chat/ChatExperience";

export const metadata: Metadata = {
  title: "Video chat",
  description: "Anonymous one-to-one video chat.",
  robots: { index: false, follow: true },
};

export default function ChatPage() {
  return <ChatExperience />;
}
