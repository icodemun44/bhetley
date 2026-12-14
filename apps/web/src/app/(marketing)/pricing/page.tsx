import type { Metadata } from "next";
import { PricingPage } from "@/features/payments/PricingPage";

export const metadata: Metadata = {
  title: "Pricing",
  description: "Upgrade to Bhetly Premium for unlimited daily chat time.",
  openGraph: {
    title: "Pricing · Bhetly",
    description: "Upgrade to Bhetly Premium for unlimited daily chat time.",
  },
  twitter: {
    title: "Pricing · Bhetly",
    description: "Upgrade to Bhetly Premium for unlimited daily chat time.",
  },
};

export default function Page() {
  return <PricingPage />;
}
