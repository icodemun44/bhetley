"use client";

import { useState } from "react";
import Link from "next/link";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { Check } from "lucide-react";
import { ParticipantKind, type SubscriptionPlan } from "@nepchat/types";
import {
  Button,
  buttonVariants,
  cn,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Spinner,
} from "@nepchat/design-system";
import { apiClient } from "@/lib/api-client";
import { useMe } from "@/features/auth/useMe";
import { redirectToEsewa } from "./esewa-redirect";

export function PricingPage() {
  const t = useTranslations("payments");
  const [openPlan, setOpenPlan] = useState<SubscriptionPlan | null>(null);

  const meQuery = useMe();
  const isSignedIn = meQuery.data?.kind === ParticipantKind.User;

  const plansQuery = useQuery({
    queryKey: ["payments", "plans"],
    queryFn: () => apiClient.payments.listPlans(),
  });
  const subscriptionQuery = useQuery({
    queryKey: ["payments", "subscription"],
    queryFn: () => apiClient.payments.getSubscriptionStatus(),
    enabled: isSignedIn,
  });
  const isAlreadyPremium = subscriptionQuery.data?.isActive ?? false;

  const initiateMutation = useMutation({
    mutationFn: (plan: SubscriptionPlan) => apiClient.payments.initiate(plan),
    onSuccess: (result) => {
      redirectToEsewa(result.form);
    },
  });

  const faqs = [
    { question: t("faq1Question"), answer: t("faq1Answer") },
    { question: t("faq2Question"), answer: t("faq2Answer") },
    { question: t("faq3Question"), answer: t("faq3Answer") },
    { question: t("faq4Question"), answer: t("faq4Answer") },
  ];

  if (plansQuery.isLoading) {
    return (
      <main id="main-content" className="mx-auto max-w-3xl px-4 py-16 text-center">
        <Spinner size={28} />
      </main>
    );
  }

  if (plansQuery.isError || !plansQuery.data) {
    return (
      <main id="main-content" className="mx-auto max-w-3xl px-4 py-16 text-center">
        <p className="text-destructive">{t("loadError")}</p>
      </main>
    );
  }

  const premiumPlan = plansQuery.data.plans[0];

  return (
    <main id="main-content" className="mx-auto max-w-3xl px-4 py-16 sm:py-20">
      <div className="flex max-w-xl flex-col gap-4">
        <span className="font-mono text-xs font-medium tracking-[0.16em] text-muted-foreground uppercase">
          {t("title")}
        </span>
        <h1 className="font-display text-balance text-4xl leading-tight font-normal tracking-tight text-foreground sm:text-5xl">
          {t("subtitle")}
        </h1>
      </div>

      <div className="mt-11 grid gap-5 sm:grid-cols-2">
        <div className="flex flex-col gap-5 rounded-2xl border border-border bg-card p-8">
          <div className="flex flex-col gap-1.5">
            <span className="text-lg font-semibold text-foreground">{t("freeTierTitle")}</span>
            <span className="font-display text-4xl font-normal">{t("freeTierPrice")}</span>
            <span className="text-sm text-muted-foreground">{t("freeTierDescription")}</span>
          </div>
          <div className="h-px bg-border" />
          <ul className="flex flex-col gap-2.5 text-sm text-foreground/85">
            {[
              t("freeTierFeature1"),
              t("freeTierFeature2"),
              t("freeTierFeature3"),
              t("freeTierFeature4"),
              t("freeTierFeature5"),
            ].map((line) => (
              <li key={line} className="flex items-start gap-2">
                <Check size={16} strokeWidth={2} className="mt-0.5 shrink-0 text-primary" />
                {line}
              </li>
            ))}
          </ul>
          <Link href="/chat" className={cn(buttonVariants({ variant: "secondary" }), "w-full")}>
            {t("freeTierCta")}
          </Link>
        </div>

        {premiumPlan && (
          <div className="flex flex-col gap-5 rounded-2xl bg-foreground p-8 text-background shadow-lg">
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center gap-2.5">
                <span className="text-lg font-semibold">{t("premiumMonthlyTitle")}</span>
                <span className="rounded-full bg-primary px-2.5 py-1 font-mono text-[10.5px] font-medium tracking-[0.1em] text-primary-foreground uppercase">
                  eSewa
                </span>
              </div>
              <span className="font-display text-4xl font-normal">
                {t("priceLabel", { price: premiumPlan.priceNpr })}
              </span>
              <span className="text-sm text-background/70">{t("premiumMonthlyDescription")}</span>
            </div>
            <div className="h-px bg-background/20" />
            <ul className="flex flex-col gap-2.5 text-sm text-background/90">
              {[t("premiumFeature1"), t("premiumFeature2"), t("premiumFeature3")].map((line) => (
                <li key={line} className="flex items-start gap-2">
                  <Check size={16} strokeWidth={2} className="mt-0.5 shrink-0" />
                  {line}
                </li>
              ))}
            </ul>
            {isAlreadyPremium ? (
              <Button disabled className="mt-auto w-full">
                {t("currentPlanLabel")}
              </Button>
            ) : isSignedIn ? (
              <Button
                onClick={() => setOpenPlan(premiumPlan.plan)}
                className="mt-auto w-full bg-primary text-primary-foreground hover:bg-primary/90"
              >
                {t("upgradeButton")}
              </Button>
            ) : (
              <Link
                href="/login"
                className={cn(
                  buttonVariants(),
                  "mt-auto w-full bg-primary text-primary-foreground hover:bg-primary/90",
                )}
              >
                {t("signInToUpgrade")}
              </Link>
            )}
          </div>
        )}
      </div>

      <div className="mt-14 flex flex-col">
        <span className="pb-3.5 font-mono text-xs font-medium tracking-[0.16em] text-muted-foreground uppercase">
          {t("faqHeading")}
        </span>
        {faqs.map(({ question, answer }) => (
          <div key={question} className="flex flex-col gap-1.5 border-t border-border py-4.5">
            <span className="font-semibold text-foreground">{question}</span>
            <p className="text-sm text-muted-foreground">{answer}</p>
          </div>
        ))}
      </div>

      <Dialog
        open={openPlan !== null}
        onOpenChange={(next) => {
          if (!next) setOpenPlan(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("confirmTitle")}</DialogTitle>
            <DialogDescription>
              {openPlan &&
                t("confirmDescription", {
                  price:
                    plansQuery.data.plans.find((option) => option.plan === openPlan)?.priceNpr ?? 0,
                })}
            </DialogDescription>
          </DialogHeader>
          {initiateMutation.isError && (
            <p className="text-sm text-destructive" aria-live="polite">
              {t("initiateError")}
            </p>
          )}
          <DialogFooter>
            <Button variant="secondary" onClick={() => setOpenPlan(null)}>
              {t("cancelButton")}
            </Button>
            <Button
              isLoading={initiateMutation.isPending}
              onClick={() => openPlan && initiateMutation.mutate(openPlan)}
            >
              {t("confirmButton")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </main>
  );
}
