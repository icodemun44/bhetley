"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { buttonVariants, LiveRegion, Spinner } from "@nepchat/design-system";
import { apiClient } from "@/lib/api-client";

export type TransactionReturnOutcome = "success" | "failure";
export type TransactionReturnVariant = "payments" | "coins";

export interface TransactionReturnPageProps {
  variant: TransactionReturnVariant;
  outcome: TransactionReturnOutcome;
  data: string | null;
}

const VARIANT_CONFIG: Record<
  TransactionReturnVariant,
  { resolveCallback: (data: string) => Promise<{ status: string }>; backHref: string }
> = {
  payments: {
    resolveCallback: (data) => apiClient.payments.submitCallback(data),
    backHref: "/pricing",
  },
  coins: {
    resolveCallback: (data) => apiClient.coins.submitPurchaseCallback(data),
    backHref: "/coins",
  },
};

const ReturnState = {
  Checking: "checking",
  Confirmed: "confirmed",
  Failed: "failed",
  Error: "error",
} as const;
type ReturnState = (typeof ReturnState)[keyof typeof ReturnState];

export function TransactionReturnPage({ variant, outcome, data }: TransactionReturnPageProps) {
  const t = useTranslations(variant);
  const { resolveCallback, backHref } = VARIANT_CONFIG[variant];
  const [state, setState] = useState<ReturnState>(
    data ? ReturnState.Checking : outcome === "success" ? ReturnState.Error : ReturnState.Failed,
  );

  useEffect(() => {
    if (!data) return;
    let cancelled = false;

    resolveCallback(data)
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
  }, [data, resolveCallback]);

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
      <Link href={backHref} className={buttonVariants()}>
        {t("return.backLabel")}
      </Link>
    </main>
  );
}
