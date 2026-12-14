import Link from "next/link";
import { getTranslations } from "next-intl/server";
import {
  Flag,
  MessageCircleHeart,
  ShieldCheck,
  Shuffle,
  SkipForward,
  Sparkles,
  Users,
  Video,
} from "lucide-react";
import { buttonVariants } from "@nepchat/design-system";

export default async function LandingPage() {
  const t = await getTranslations();

  const features = [
    {
      icon: Video,
      title: t("landing.features.videoTitle"),
      description: t("landing.features.videoDescription"),
      card: "bg-accent",
      heading: "text-accent-foreground",
      desc: "text-accent-foreground/75",
    },
    {
      icon: Sparkles,
      title: t("landing.features.matchTitle"),
      description: t("landing.features.matchDescription"),
      card: "bg-secondary",
      heading: "text-secondary-foreground",
      desc: "text-secondary-foreground/75",
    },
    {
      icon: ShieldCheck,
      title: t("landing.features.safetyTitle"),
      description: t("landing.features.safetyDescription"),
      card: "bg-primary/10",
      heading: "text-foreground",
      desc: "text-muted-foreground",
    },
    {
      icon: Users,
      title: t("landing.features.followTitle"),
      description: t("landing.features.followDescription"),
      card: "bg-muted",
      heading: "text-foreground",
      desc: "text-muted-foreground",
    },
  ];

  const steps = [
    {
      icon: MessageCircleHeart,
      title: t("landing.steps.step1Title"),
      description: t("landing.steps.step1Description"),
      card: "bg-accent",
      heading: "text-accent-foreground",
      desc: "text-accent-foreground/75",
    },
    {
      icon: Shuffle,
      title: t("landing.steps.step2Title"),
      description: t("landing.steps.step2Description"),
      card: "bg-primary/10",
      heading: "text-foreground",
      desc: "text-muted-foreground",
    },
    {
      icon: SkipForward,
      title: t("landing.steps.step3Title"),
      description: t("landing.steps.step3Description"),
      card: "bg-secondary",
      heading: "text-secondary-foreground",
      desc: "text-secondary-foreground/75",
    },
  ];

  return (
    <main id="main-content">
      <section className="px-4 py-24 sm:py-32">
        <div className="mx-auto flex max-w-2xl flex-col items-center gap-6 text-center">
          <h1 className="text-balance text-5xl font-medium tracking-tight text-foreground sm:text-6xl">
            {t("landing.title")}
          </h1>
          <p className="text-balance text-lg text-muted-foreground">{t("landing.subtitle")}</p>
          <Link href="/chat" className={buttonVariants({ size: "lg" })}>
            {t("common.startChat")}
          </Link>
          <div className="flex flex-col items-center gap-2 text-sm text-muted-foreground">
            <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-1.5">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck size={15} aria-hidden="true" className="text-primary" />
                {t("landing.trustModeration")}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Flag size={15} aria-hidden="true" className="text-primary" />
                {t("landing.trustReport")}
              </span>
            </div>
            <p>{t("landing.ageNotice")}</p>
          </div>
        </div>
      </section>

      <section className="px-4 py-20">
        <div className="mx-auto max-w-4xl">
          <h2 className="mb-10 text-balance text-3xl font-bold text-foreground">
            {t("landing.features.heading")}
          </h2>
          <div className="grid gap-5 sm:grid-cols-2">
            {features.map(({ icon: Icon, title, description, card, heading, desc }) => (
              <div key={title} className={`relative overflow-hidden rounded-2xl p-6 ${card}`}>
                <Icon
                  size={72}
                  strokeWidth={1.5}
                  aria-hidden="true"
                  className={`absolute -top-3 -right-3 ${heading} opacity-15`}
                />
                <h3 className={`relative mb-1.5 text-lg font-semibold ${heading}`}>{title}</h3>
                <p className={`relative text-sm ${desc}`}>{description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-card px-4 py-16">
        <div className="mx-auto max-w-6xl">
          <div className="mb-10 text-center">
            <h2 className="text-balance text-3xl font-bold text-foreground">
              {t("landing.steps.heading")}
            </h2>
          </div>
          <div className="relative grid gap-6 sm:grid-cols-3">
            <div
              aria-hidden="true"
              className="absolute inset-x-0 top-10 hidden border-t-2 border-dashed border-border sm:block"
            />
            {steps.map(({ icon: Icon, title, description, card, heading, desc }, index) => (
              <div
                key={title}
                className={`relative flex flex-col items-center rounded-2xl p-6 text-center ${card}`}
              >
                <span
                  className={`mb-3 flex size-11 items-center justify-center rounded-full bg-card text-sm font-bold ${heading} shadow-sm`}
                >
                  {index + 1}
                </span>
                <Icon size={22} aria-hidden="true" className={`mb-3 ${heading}`} />
                <h3 className={`mb-1.5 font-semibold ${heading}`}>{title}</h3>
                <p className={`text-sm ${desc}`}>{description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="px-4 py-16">
        <div className="mx-auto max-w-2xl text-center">
          <p className="mb-2 text-sm font-semibold tracking-wide text-primary uppercase">
            {t("landing.why.eyebrow")}
          </p>
          <h2 className="mb-4 text-balance text-3xl font-bold text-foreground">
            {t("landing.why.heading")}
          </h2>
          <p className="text-balance text-muted-foreground">{t("landing.why.body")}</p>
        </div>
      </section>

      <section className="mx-4 mb-16 rounded-2xl bg-primary px-4 py-14 text-center text-primary-foreground sm:mx-auto sm:max-w-6xl">
        <h2 className="mb-2 text-balance text-2xl font-bold sm:text-3xl">
          {t("landing.finalCta.heading")}
        </h2>
        <p className="mb-6 text-primary-foreground/80">{t("landing.finalCta.body")}</p>
        <Link href="/chat" className={buttonVariants({ variant: "secondary", size: "lg" })}>
          {t("common.startChat")}
        </Link>
      </section>

      <footer className="border-t border-border px-4 py-8 text-center text-sm text-muted-foreground">
        <p className="font-semibold text-foreground">{t("common.brand")}</p>
        <p className="mt-1">{t("landing.footer.tagline")}</p>
        <p className="mt-3">
          <Link href="/pricing" className="hover:text-foreground">
            Pricing
          </Link>
        </p>
      </footer>
    </main>
  );
}
