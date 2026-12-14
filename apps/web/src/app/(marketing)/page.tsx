import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { ArrowRight, Flag, ShieldCheck, ShieldEllipsis, UserRoundPlus, Video } from "lucide-react";
import { buttonVariants, Logo, Sunburst } from "@nepchat/design-system";

export default async function LandingPage() {
  const t = await getTranslations();

  const features = [
    {
      icon: Video,
      title: t("landing.features.videoTitle"),
      description: t("landing.features.videoDescription"),
    },
    {
      icon: UserRoundPlus,
      title: t("landing.features.matchTitle"),
      description: t("landing.features.matchDescription"),
    },
    {
      icon: ShieldCheck,
      title: t("landing.features.safetyTitle"),
      description: t("landing.features.safetyDescription"),
    },
    {
      icon: ShieldEllipsis,
      title: t("landing.features.followTitle"),
      description: t("landing.features.followDescription"),
    },
  ];

  const steps = [
    {
      number: "01",
      title: t("landing.steps.step1Title"),
      description: t("landing.steps.step1Description"),
    },
    {
      number: "02",
      title: t("landing.steps.step2Title"),
      description: t("landing.steps.step2Description"),
    },
    {
      number: "03",
      title: t("landing.steps.step3Title"),
      description: t("landing.steps.step3Description"),
    },
  ];

  return (
    <main id="main-content">
      <section className="flex flex-col items-center gap-10 px-4 py-10 sm:py-14">
        <div className="flex flex-col items-center gap-0 text-center">
          <span className="pb-3 font-mono text-xs font-medium tracking-[0.2em] text-muted-foreground uppercase">
            {t("landing.eyebrow")}
          </span>
          <h1 className="font-display text-[clamp(6rem,26vw,16rem)] leading-[0.85] font-normal tracking-tight text-foreground">
            {t("common.brand")}
          </h1>
          <div className="relative -mt-6 flex size-[240px] items-center justify-center sm:-mt-10 sm:size-[320px]">
            <Sunburst className="absolute inset-0 size-full text-primary" />
            <Link
              href="/chat"
              className="group relative flex size-[142px] flex-col items-center justify-center gap-2.5 rounded-full border-4 border-background bg-primary shadow-[0_14px_28px_-10px_rgba(53,104,143,0.7)] transition-all hover:-translate-y-0.5 hover:shadow-[0_22px_40px_-12px_rgba(53,104,143,0.78)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/40 sm:size-[190px]"
            >
              <span className="font-display px-2 text-center text-2xl leading-[1.02] font-normal text-primary-foreground sm:text-4xl">
                {t("landing.sayHello")}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-primary-foreground/35 bg-primary-foreground/15 py-1.5 pr-2.5 pl-3 font-mono text-[9px] font-medium tracking-[0.12em] text-primary-foreground uppercase sm:text-[10.5px]">
                {t("landing.tapToStart")}
                <ArrowRight size={13} strokeWidth={2.2} aria-hidden="true" />
              </span>
            </Link>
          </div>
          <div className="mt-6 flex items-center gap-2">
            <span aria-hidden="true" className="size-2 rounded-full bg-success" />
            <span className="font-mono text-xs font-medium tracking-[0.14em] text-success uppercase">
              {t("landing.liveStatus")}
            </span>
          </div>
          <p className="mt-5 max-w-md text-lg text-pretty text-foreground/85">
            {t("landing.subtitle")}
          </p>
          <div className="mt-7 flex flex-col items-center gap-3">
            <Link href="/chat" className={buttonVariants({ variant: "secondary", size: "lg" })}>
              {t("chat.startTextButton")}
            </Link>
          </div>
        </div>
      </section>

      <section className="px-4 py-16 sm:py-20">
        <div className="mx-auto grid max-w-5xl gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {features.map(({ icon: Icon, title, description }) => (
            <div
              key={title}
              className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-6 shadow-sm"
            >
              <Icon size={24} strokeWidth={1.75} aria-hidden="true" className="text-primary" />
              <h3 className="text-lg font-semibold text-foreground">{title}</h3>
              <p className="text-sm text-muted-foreground">{description}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="bg-muted px-4 py-16 sm:py-20">
        <div className="mx-auto max-w-5xl">
          <h2 className="font-display mb-10 text-balance text-3xl font-normal tracking-tight text-foreground sm:text-4xl">
            {t("landing.steps.heading")}
          </h2>
          <div className="grid gap-8 sm:grid-cols-3">
            {steps.map(({ number, title, description }) => (
              <div key={number} className="flex flex-col gap-2.5">
                <span className="font-mono text-sm text-primary">{number}</span>
                <h3 className="text-lg font-semibold text-foreground">{title}</h3>
                <p className="text-sm text-muted-foreground">{description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="px-4 py-16 sm:py-24">
        <div className="mx-auto grid max-w-5xl gap-10 sm:grid-cols-2 sm:items-start">
          <h2 className="font-display text-balance text-4xl leading-tight font-normal tracking-tight text-foreground sm:text-5xl">
            {t("landing.why.heading")}
          </h2>
          <div className="flex flex-col gap-4">
            <p className="text-lg text-pretty text-foreground/85">{t("landing.why.body")}</p>
          </div>
        </div>
      </section>

      <section className="mx-4 mb-16 rounded-2xl bg-foreground px-6 py-14 text-center text-background sm:mx-auto sm:max-w-5xl sm:px-16">
        <h2 className="font-display mx-auto mb-7 max-w-xl text-balance text-3xl font-normal tracking-tight sm:text-4xl">
          {t("landing.finalCta.heading")}
        </h2>
        <Link href="/chat" className={buttonVariants({ size: "lg" })}>
          {t("common.startChat")}
        </Link>
      </section>

      <footer className="border-t border-border px-4 py-12 sm:px-16">
        <div className="mx-auto flex max-w-5xl flex-col gap-10 sm:flex-row sm:items-start">
          <div className="flex flex-col gap-2.5">
            <Logo size={22} />
            <p className="text-sm text-muted-foreground">{t("landing.footer.tagline")}</p>
            <span className="mt-1 w-fit rounded-full bg-warning-surface px-2.5 py-1.5 font-mono text-[11px] font-medium tracking-[0.1em] text-warning uppercase">
              {t("landing.footer.ageBadge")}
            </span>
          </div>
          <div className="flex flex-1 flex-wrap justify-end gap-12">
            <div className="flex flex-col gap-2">
              <span className="font-mono text-[11px] font-medium tracking-[0.14em] text-muted-foreground uppercase">
                {t("landing.footer.productHeading")}
              </span>
              <a href="#how-it-works" className="text-sm text-foreground/70 hover:text-foreground">
                {t("landing.footer.howItWorks")}
              </a>
              <Link href="/pricing" className="text-sm text-foreground/70 hover:text-foreground">
                {t("landing.footer.pricing")}
              </Link>
              <Link href="/coins" className="text-sm text-foreground/70 hover:text-foreground">
                {t("landing.footer.coins")}
              </Link>
            </div>
            <div className="flex flex-col gap-2">
              <span className="font-mono text-[11px] font-medium tracking-[0.14em] text-muted-foreground uppercase">
                {t("landing.footer.safetyHeading")}
              </span>
              <Link
                href="/legal/community-guidelines"
                className="text-sm text-foreground/70 hover:text-foreground"
              >
                {t("landing.footer.guidelines")}
              </Link>
              <span className="inline-flex items-center gap-1.5 text-sm text-foreground/70">
                <Flag size={13} strokeWidth={1.85} aria-hidden="true" />
                {t("landing.footer.reportProblem")}
              </span>
            </div>
            <div className="flex flex-col gap-2">
              <span className="font-mono text-[11px] font-medium tracking-[0.14em] text-muted-foreground uppercase">
                {t("landing.footer.legalHeading")}
              </span>
              <Link
                href="/legal/terms"
                className="text-sm text-foreground/70 hover:text-foreground"
              >
                {t("landing.footer.terms")}
              </Link>
              <Link
                href="/legal/privacy"
                className="text-sm text-foreground/70 hover:text-foreground"
              >
                {t("landing.footer.privacy")}
              </Link>
            </div>
          </div>
        </div>
      </footer>
    </main>
  );
}
