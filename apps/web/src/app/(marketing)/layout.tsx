import type { ReactNode } from "react";
import { SiteFooter } from "@/features/layout/SiteFooter";

export default function MarketingLayout({ children }: { children: ReactNode }) {
  return (
    <>
      {children}
      <SiteFooter />
    </>
  );
}
