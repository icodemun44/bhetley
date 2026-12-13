import type { ReactNode } from "react";
import Link from "next/link";
import { HeaderBar } from "@nepchat/components";
import { SkipLink } from "@nepchat/design-system";
import { HeaderAuthAction } from "@/features/auth/HeaderAuthAction";
import { LanguageToggle } from "@/features/i18n/LanguageToggle";

export default function MarketingLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <SkipLink />
      <HeaderBar
        variant="floating"
        brand={
          <Link href="/" className="text-foreground hover:text-primary">
            NepChat
          </Link>
        }
        nav={
          <>
            <Link href="/connections" className="hover:text-foreground">
              Connections
            </Link>
            <Link href="/pricing" className="hover:text-foreground">
              Pricing
            </Link>
          </>
        }
        actions={
          <span className="flex items-center gap-3">
            <LanguageToggle />
            <HeaderAuthAction />
          </span>
        }
      />
      {children}
    </>
  );
}
