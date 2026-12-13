"use client";

import { useState } from "react";
import Link from "next/link";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { Sparkles } from "lucide-react";
import { ParticipantKind, type SubscriptionPlan } from "@nepchat/types";
import {
  Button,
  buttonVariants,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Spinner,
} from "@nepchat/design-system";
import { apiClient } from "@/lib/api-client";
import { redirectToEsewa } from "./esewa-redirect";

export function PricingPage() {
  const t = useTranslations("payments");
  const [openPlan, setOpenPlan] = useState<SubscriptionPlan | null>(null);

  const meQuery = useQuery({ queryKey: ["me"], queryFn: () => apiClient.auth.me() });
  const plansQuery = useQuery({
    queryKey: ["payments", "plans"],
    queryFn: () => apiClient.payments.listPlans(),
  });

  const initiateMutation = useMutation({
    mutationFn: (plan: SubscriptionPlan) => apiClient.payments.initiate(plan),
    onSuccess: (result) => {
      redirectToEsewa(result.form);
    },
  });

  const isSignedIn = meQuery.data?.kind === ParticipantKind.User;

  if (plansQuery.isLoading) {
    return (
      <main id="main-content" className="mx-auto max-w-2xl px-4 py-16 text-center">
        <Spinner size={28} />
      </main>
    );
  }

  if (plansQuery.isError || !plansQuery.data) {
    return (
      <main id="main-content" className="mx-auto max-w-2xl px-4 py-16 text-center">
        <p className="text-destructive">{t("loadError")}</p>
      </main>
    );
  }

  return (
    <main id="main-content" className="mx-auto max-w-2xl px-4 py-16">
      <h1 className="mb-2 text-balance text-3xl font-bold text-foreground">{t("title")}</h1>
      <p className="mb-8 text-muted-foreground">{t("subtitle")}</p>

      <ul className="flex flex-col gap-4">
        {plansQuery.data.plans.map((option) => (
          <li
            key={option.plan}
            className="flex flex-col items-start justify-between gap-6 rounded-xl border border-primary/30 bg-card p-6 shadow-sm sm:flex-row sm:items-center"
          >
            <div className="flex items-start gap-4">
              <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-accent text-accent-foreground">
                <Sparkles size={20} aria-hidden="true" />
              </span>
              <div>
                <p className="text-lg font-semibold text-card-foreground">
                  {t("premiumMonthlyTitle")}
                </p>
                <p className="text-sm text-muted-foreground">{t("premiumMonthlyDescription")}</p>
                <p className="mt-2 text-2xl font-bold text-foreground">
                  {t("priceLabel", { price: option.priceNpr })}
                </p>
              </div>
            </div>

            {isSignedIn ? (
              <Button onClick={() => setOpenPlan(option.plan)}>{t("upgradeButton")}</Button>
            ) : (
              <Link href="/login" className={buttonVariants()}>
                {t("signInToUpgrade")}
              </Link>
            )}
          </li>
        ))}
      </ul>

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
