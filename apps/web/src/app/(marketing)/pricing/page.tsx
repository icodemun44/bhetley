import type { Metadata } from "next";
import { PricingPage } from "@/features/payments/PricingPage";

export const metadata: Metadata = {
  title: "Pricing",
  description: "Upgrade to NepChat Premium for unlimited daily chat time.",
};

export default function Page() {
  return <PricingPage />;
}
