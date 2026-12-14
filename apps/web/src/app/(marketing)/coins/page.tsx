import type { Metadata } from "next";
import { CoinsPage } from "@/features/coins/CoinsPage";

export const metadata: Metadata = {
  title: "Coins",
  description: "Buy coins and send gifts to people you've connected with on Bhetly.",
  robots: { index: false, follow: true },
};

export default function Page() {
  return <CoinsPage />;
}
