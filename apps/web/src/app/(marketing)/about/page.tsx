import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { buttonVariants } from "@bhetly/design-system";

const TITLE = "About Bhetly";
const DESCRIPTION =
  "Bhetly is a Nepal-first place to talk to someone new by video or text, no profile required. Here's why we built it this way.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  openGraph: { title: TITLE, description: DESCRIPTION },
  twitter: { title: TITLE, description: DESCRIPTION },
};

export default async function AboutPage() {
  const t = await getTranslations("about");
  const tCommon = await getTranslations("common");

  return (
    <main id="main-content" className="mx-auto max-w-3xl px-4 py-14 sm:py-20">
      <div className="mb-12 flex flex-col gap-3">
        <span className="font-mono text-xs font-medium tracking-[0.2em] text-muted-foreground uppercase">
          {t("eyebrow")}
        </span>
        <h1 className="font-display text-balance text-4xl font-normal tracking-tight text-foreground sm:text-5xl">
          {t("title")}
        </h1>
        <p className="text-lg text-pretty text-foreground/85">{t("intro")}</p>
      </div>

      <div className="flex flex-col gap-10">
        <section>
          <h2 className="mb-2 text-xl font-semibold text-foreground">{t("nameHeading")}</h2>
          <p className="text-foreground/80">{t("nameBody")}</p>
        </section>

        <section>
          <h2 className="mb-2 text-xl font-semibold text-foreground">{t("whyHeading")}</h2>
          <p className="mb-3 text-foreground/80">{t("whyBody1")}</p>
          <p className="text-foreground/80">{t("whyBody2")}</p>
        </section>

        <section className="rounded-2xl border border-border bg-card p-6">
          <h2 className="mb-2 text-xl font-semibold text-foreground">{t("safetyHeading")}</h2>
          <p className="mb-3 text-foreground/80">{t("safetyBody")}</p>
          <Link href="/safety" className="text-sm font-medium text-primary hover:underline">
            {t("safetyLinkLabel")} →
          </Link>
        </section>
      </div>

      <div className="mt-14 rounded-2xl bg-foreground px-6 py-12 text-center text-background sm:px-12">
        <h2 className="font-display mx-auto mb-2 max-w-xl text-balance text-2xl font-normal tracking-tight sm:text-3xl">
          {t("ctaHeading")}
        </h2>
        <p className="mx-auto mb-6 max-w-md text-sm text-background/80">{t("ctaBody")}</p>
        <Link href="/chat" className={buttonVariants({ size: "lg" })}>
          {tCommon("startChat")}
        </Link>
      </div>
    </main>
  );
}
