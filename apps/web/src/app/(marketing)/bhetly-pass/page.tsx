import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Flame, Gift, Sparkles, Trophy } from "lucide-react";
import { buttonVariants } from "@bhetly/design-system";

const TITLE = "Bhetly Pass";
const DESCRIPTION =
  "Complete daily quests for XP, streaks, and badges on Bhetly. Premium subscribers earn bonus coins on every quest, automatically.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  openGraph: { title: TITLE, description: DESCRIPTION },
  twitter: { title: TITLE, description: DESCRIPTION },
};

export default async function BhetlyPassPage() {
  const t = await getTranslations("bhetlyPass");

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

      <div className="mb-12 flex flex-col gap-6">
        <section className="flex gap-4 rounded-2xl border border-border bg-card p-6">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
            <Trophy size={18} strokeWidth={1.9} aria-hidden="true" />
          </span>
          <div>
            <h2 className="mb-1.5 text-lg font-semibold text-foreground">{t("questsHeading")}</h2>
            <p className="text-sm text-foreground/80">{t("questsBody")}</p>
          </div>
        </section>

        <section className="flex gap-4 rounded-2xl border border-border bg-card p-6">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
            <Flame size={18} strokeWidth={1.9} aria-hidden="true" />
          </span>
          <div>
            <h2 className="mb-1.5 text-lg font-semibold text-foreground">{t("streaksHeading")}</h2>
            <p className="text-sm text-foreground/80">{t("streaksBody")}</p>
          </div>
        </section>

        <section className="flex gap-4 rounded-2xl border border-border bg-card p-6">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
            <Gift size={18} strokeWidth={1.9} aria-hidden="true" />
          </span>
          <div>
            <h2 className="mb-1.5 text-lg font-semibold text-foreground">{t("premiumHeading")}</h2>
            <p className="text-sm text-foreground/80">{t("premiumBody")}</p>
          </div>
        </section>

        <section className="flex gap-4 rounded-2xl border border-dashed border-border p-6">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground">
            <Sparkles size={18} strokeWidth={1.9} aria-hidden="true" />
          </span>
          <div>
            <h2 className="mb-1.5 flex items-center gap-2 text-lg font-semibold text-foreground">
              {t("seasonsHeading")}
              <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium tracking-wide text-muted-foreground uppercase">
                {t("comingSoonLabel")}
              </span>
            </h2>
            <p className="text-sm text-foreground/80">{t("seasonsBody")}</p>
          </div>
        </section>
      </div>

      <div className="rounded-2xl bg-foreground px-6 py-12 text-center text-background sm:px-12">
        <h2 className="font-display mx-auto mb-2 max-w-xl text-balance text-2xl font-normal tracking-tight sm:text-3xl">
          {t("ctaHeading")}
        </h2>
        <p className="mx-auto mb-6 max-w-md text-sm text-background/80">{t("ctaBody")}</p>
        <Link href="/pricing" className={buttonVariants({ size: "lg" })}>
          {t("ctaButton")}
        </Link>
      </div>
    </main>
  );
}
