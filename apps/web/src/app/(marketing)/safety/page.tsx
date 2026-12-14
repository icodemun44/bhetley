import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { AlertTriangle, Eye, Flag, MapPin, Shield, ShieldCheck, UserX } from "lucide-react";

const LAST_REVIEWED_DATE = "2026-09-03";

const TITLE = "Safety Center";
const DESCRIPTION =
  "How Bhetly protects you on random video and text chat: reporting, blocking, automatic moderation, and forced relay so no one sees your IP address.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  openGraph: { title: `${TITLE} · Bhetly`, description: DESCRIPTION },
  twitter: { title: `${TITLE} · Bhetly`, description: DESCRIPTION },
};

export default async function SafetyPage() {
  const t = await getTranslations("safety");

  return (
    <main id="main-content" className="mx-auto max-w-3xl px-4 py-14 sm:py-20">
      <div className="mb-12 flex flex-col gap-3">
        <span className="font-mono text-xs font-medium tracking-[0.2em] text-muted-foreground uppercase">
          {t("eyebrow")}
        </span>
        <h1 className="font-display text-balance text-4xl font-normal tracking-tight text-foreground sm:text-5xl">
          {t("title")}
        </h1>
        <p className="text-lg text-pretty text-foreground/85">{t("subtitle")}</p>
      </div>

      <div className="flex flex-col gap-12">
        <section>
          <h2 className="mb-4 text-xl font-semibold text-foreground">{t("beforeHeading")}</h2>
          <ul className="flex flex-col gap-3">
            {[t("beforeAge"), t("beforePersonal"), t("beforeInstinct")].map((item) => (
              <li key={item} className="flex gap-3 text-foreground/80">
                <ShieldCheck
                  size={18}
                  strokeWidth={1.9}
                  className="mt-0.5 shrink-0 text-primary"
                  aria-hidden="true"
                />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </section>

        <section>
          <h2 className="mb-4 text-xl font-semibold text-foreground">{t("duringHeading")}</h2>
          <ul className="flex flex-col gap-3">
            {[t("duringSkip"), t("duringBlock"), t("duringModeration")].map((item) => (
              <li key={item} className="flex gap-3 text-foreground/80">
                <UserX
                  size={18}
                  strokeWidth={1.9}
                  className="mt-0.5 shrink-0 text-primary"
                  aria-hidden="true"
                />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="rounded-2xl border border-border bg-card p-6">
          <h2 className="mb-4 text-xl font-semibold text-foreground">{t("automaticHeading")}</h2>
          <div className="flex flex-col gap-4">
            <div className="flex gap-3">
              <Eye
                size={18}
                strokeWidth={1.9}
                className="mt-0.5 shrink-0 text-primary"
                aria-hidden="true"
              />
              <p className="text-sm text-foreground/80">{t("automaticFrame")}</p>
            </div>
            <div className="flex gap-3">
              <Shield
                size={18}
                strokeWidth={1.9}
                className="mt-0.5 shrink-0 text-primary"
                aria-hidden="true"
              />
              <p className="text-sm text-foreground/80">{t("automaticRelay")}</p>
            </div>
            <div className="flex gap-3">
              <MapPin
                size={18}
                strokeWidth={1.9}
                className="mt-0.5 shrink-0 text-primary"
                aria-hidden="true"
              />
              <p className="text-sm text-foreground/80">{t("automaticRegion")}</p>
            </div>
            <div className="flex gap-3">
              <AlertTriangle
                size={18}
                strokeWidth={1.9}
                className="mt-0.5 shrink-0 text-primary"
                aria-hidden="true"
              />
              <p className="text-sm text-foreground/80">{t("automaticNewAccount")}</p>
            </div>
          </div>
        </section>

        <section id="reporting" className="scroll-mt-24">
          <h2 className="mb-2 flex items-center gap-2 text-xl font-semibold text-foreground">
            <Flag size={18} strokeWidth={1.9} aria-hidden="true" />
            {t("reportingHeading")}
          </h2>
          <p className="text-foreground/80">{t("reportingBody")}</p>
        </section>

        <section>
          <h2 className="mb-2 text-xl font-semibold text-foreground">{t("outsideHeading")}</h2>
          <p className="text-foreground/80">{t("outsideBody")}</p>
        </section>

        <section className="border-t border-border pt-8 text-sm text-muted-foreground">
          <p>
            {t("moreHeading")}: {t("moreBody")}{" "}
            <Link
              href="/legal/community-guidelines"
              className="font-medium text-primary hover:underline"
            >
              Community Guidelines
            </Link>
            .
          </p>
          <p className="mt-2">
            Last reviewed:{" "}
            <time dateTime={LAST_REVIEWED_DATE}>
              {new Date(LAST_REVIEWED_DATE).toLocaleDateString("en-US", {
                year: "numeric",
                month: "long",
                day: "numeric",
                timeZone: "UTC",
              })}
            </time>
          </p>
        </section>
      </div>
    </main>
  );
}
