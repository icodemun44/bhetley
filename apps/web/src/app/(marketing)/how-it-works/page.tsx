import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Flag, MessageCircle, ShieldCheck, Video } from "lucide-react";
import { buttonVariants } from "@bhetly/design-system";

const TITLE = "How Bhetly works";
const DESCRIPTION =
  "How matching, moderation, following, and Premium work on Bhetly, Nepal's anonymous video and text chat.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  openGraph: { title: TITLE, description: DESCRIPTION },
  twitter: { title: TITLE, description: DESCRIPTION },
};

export default async function HowItWorksPage() {
  const t = await getTranslations("howItWorks");
  const tCommon = await getTranslations("common");

  const steps = [
    { icon: Video, heading: t("step1Heading"), body: t("step1Body") },
    { icon: MessageCircle, heading: t("step2Heading"), body: t("step2Body") },
    { icon: ShieldCheck, heading: t("step3Heading"), body: t("step3Body") },
    { icon: Flag, heading: t("step4Heading"), body: t("step4Body") },
  ];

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

      <ol className="mb-12 flex flex-col gap-6">
        {steps.map(({ icon: Icon, heading, body }, index) => (
          <li
            key={heading}
            className="flex gap-4 rounded-2xl border border-border bg-card p-6 shadow-sm"
          >
            <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
              <Icon size={18} strokeWidth={1.9} aria-hidden="true" />
            </span>
            <div>
              <p className="mb-1 font-mono text-xs font-medium text-muted-foreground">
                {String(index + 1).padStart(2, "0")}
              </p>
              <h2 className="mb-1.5 text-lg font-semibold text-foreground">{heading}</h2>
              <p className="text-sm text-foreground/80">{body}</p>
            </div>
          </li>
        ))}
      </ol>

      <div className="mb-8 flex flex-col gap-10">
        <section>
          <h2 className="mb-2 text-xl font-semibold text-foreground">{t("limitsHeading")}</h2>
          <p className="text-foreground/80">{t("limitsBody")}</p>
        </section>
        <section>
          <h2 className="mb-2 text-xl font-semibold text-foreground">{t("socialHeading")}</h2>
          <p className="text-foreground/80">{t("socialBody")}</p>
        </section>
      </div>

      <div className="rounded-2xl bg-foreground px-6 py-12 text-center text-background sm:px-12">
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
