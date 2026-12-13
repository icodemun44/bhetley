"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { buttonVariants, LiveRegion, Spinner } from "@nepchat/design-system";
import { apiClient } from "@/lib/api-client";

export type PaymentReturnOutcome = "success" | "failure";

export interface PaymentReturnPageProps {
  outcome: PaymentReturnOutcome;
  data: string | null;
}

const ReturnState = {
  Checking: "checking",
  Confirmed: "confirmed",
  Failed: "failed",
  Error: "error",
} as const;
type ReturnState = (typeof ReturnState)[keyof typeof ReturnState];

export function PaymentReturnPage({ outcome, data }: PaymentReturnPageProps) {
  const t = useTranslations("payments");
  const [state, setState] = useState<ReturnState>(
    data ? ReturnState.Checking : outcome === "success" ? ReturnState.Error : ReturnState.Failed,
  );

  useEffect(() => {
    if (!data) return;
    let cancelled = false;

    apiClient.payments
      .submitCallback(data)
      .then((result) => {
        if (cancelled) return;
        setState(result.status === "SUCCESS" ? ReturnState.Confirmed : ReturnState.Failed);
      })
      .catch(() => {
        if (!cancelled) setState(ReturnState.Error);
      });

    return () => {
      cancelled = true;
    };
  }, [data]);

  return (
    <main
      id="main-content"
      className="mx-auto flex max-w-lg flex-col items-center gap-4 px-4 py-24 text-center"
    >
      <LiveRegion message={t(`return.${state}Title`)} />
      {state === ReturnState.Checking && <Spinner size={28} />}
      <h1 className="text-balance text-2xl font-bold text-foreground">
        {t(`return.${state}Title`)}
      </h1>
      <p className="text-muted-foreground">{t(`return.${state}Body`)}</p>
      <Link href="/pricing" className={buttonVariants()}>
        {t("return.backToPricing")}
      </Link>
    </main>
  );
}
