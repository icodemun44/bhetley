import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Flag } from "lucide-react";
import { Logo } from "@bhetly/design-system";

export async function SiteFooter() {
  const t = await getTranslations("footer");
  const year = new Date().getFullYear();

  return (
    <footer className="border-t border-border px-4 py-12 sm:px-16">
      <div className="mx-auto flex max-w-5xl flex-col gap-10 sm:flex-row sm:items-start">
        <div className="flex flex-col gap-2.5">
          <Link href="/" aria-label="Bhetly home">
            <Logo size={22} />
          </Link>
          <p className="max-w-56 text-sm text-muted-foreground">{t("tagline")}</p>
        </div>
        <div className="flex flex-1 flex-wrap justify-start gap-x-12 gap-y-8 sm:justify-end">
          <div className="flex flex-col gap-2">
            <span className="font-mono text-[11px] font-medium tracking-[0.14em] text-muted-foreground uppercase">
              {t("productHeading")}
            </span>
            <Link href="/how-it-works" className="text-sm text-foreground/70 hover:text-foreground">
              {t("howItWorks")}
            </Link>
            <Link href="/pricing" className="text-sm text-foreground/70 hover:text-foreground">
              {t("pricing")}
            </Link>
            <Link href="/coins" className="text-sm text-foreground/70 hover:text-foreground">
              {t("coins")}
            </Link>
            <Link href="/bhetly-pass" className="text-sm text-foreground/70 hover:text-foreground">
              {t("bhetlyPass")}
            </Link>
          </div>
          <div className="flex flex-col gap-2">
            <span className="font-mono text-[11px] font-medium tracking-[0.14em] text-muted-foreground uppercase">
              {t("communityHeading")}
            </span>
            <Link href="/safety" className="text-sm text-foreground/70 hover:text-foreground">
              {t("safetyCenter")}
            </Link>
            <Link
              href="/legal/community-guidelines"
              className="text-sm text-foreground/70 hover:text-foreground"
            >
              {t("guidelines")}
            </Link>
            <Link href="/faq" className="text-sm text-foreground/70 hover:text-foreground">
              {t("faq")}
            </Link>
            <Link
              href="/safety#reporting"
              className="inline-flex items-center gap-1.5 text-sm text-foreground/70 hover:text-foreground"
            >
              <Flag size={13} strokeWidth={1.85} aria-hidden="true" />
              {t("reportProblem")}
            </Link>
          </div>
          <div className="flex flex-col gap-2">
            <span className="font-mono text-[11px] font-medium tracking-[0.14em] text-muted-foreground uppercase">
              {t("companyHeading")}
            </span>
            <Link href="/about" className="text-sm text-foreground/70 hover:text-foreground">
              {t("about")}
            </Link>
          </div>
          <div className="flex flex-col gap-2">
            <span className="font-mono text-[11px] font-medium tracking-[0.14em] text-muted-foreground uppercase">
              {t("legalHeading")}
            </span>
            <Link href="/legal/terms" className="text-sm text-foreground/70 hover:text-foreground">
              {t("terms")}
            </Link>
            <Link
              href="/legal/privacy"
              className="text-sm text-foreground/70 hover:text-foreground"
            >
              {t("privacy")}
            </Link>
          </div>
        </div>
      </div>
      <p className="mx-auto mt-10 max-w-5xl text-xs text-muted-foreground">
        {t("copyright", { year })}
      </p>
    </footer>
  );
}
