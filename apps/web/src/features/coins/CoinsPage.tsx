"use client";

import { useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { CheckCircle2, Clock, Coins as CoinsIcon, Gift, ShoppingBag, Wallet } from "lucide-react";
import { useInfiniteCursorPage } from "@nepchat/hooks";
import type { CoinGiftResult } from "@nepchat/client";
import { CoinGiftStatus, ParticipantKind } from "@nepchat/types";
import {
  Button,
  buttonVariants,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Spinner,
} from "@nepchat/design-system";
import { apiClient } from "@/lib/api-client";
import { redirectToEsewa } from "@/features/payments/esewa-redirect";

const WALLET_QUERY_KEY = ["coins", "wallet"];
const RECEIVED_QUERY_KEY = ["coins", "gifts", "received"];
const SENT_QUERY_KEY = ["coins", "gifts", "sent"];
const QUICK_PICK_COIN_AMOUNTS = [50, 100, 500, 1000] as const;
const MIN_PURCHASE_COINS = 10;

export function CoinsPage() {
  const t = useTranslations("coins");
  const queryClient = useQueryClient();
  const [purchaseCoins, setPurchaseCoins] = useState<number>(100);
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);

  const meQuery = useQuery({ queryKey: ["me"], queryFn: () => apiClient.auth.me() });
  const isSignedIn = meQuery.data?.kind === ParticipantKind.User;

  const walletQuery = useQuery({
    queryKey: WALLET_QUERY_KEY,
    queryFn: () => apiClient.coins.getWallet(),
    enabled: isSignedIn,
  });

  const received = useInfiniteCursorPage({
    queryKey: RECEIVED_QUERY_KEY,
    fetchPage: (cursor) => apiClient.coins.listReceivedGifts(cursor),
    enabled: isSignedIn,
  });

  const sent = useInfiniteCursorPage({
    queryKey: SENT_QUERY_KEY,
    fetchPage: (cursor) => apiClient.coins.listSentGifts(cursor),
    enabled: isSignedIn,
  });

  const initiateMutation = useMutation({
    mutationFn: (coins: number) => apiClient.coins.initiatePurchase(coins),
    onSuccess: (result) => {
      redirectToEsewa(result.form);
    },
  });

  const claimMutation = useMutation({
    mutationFn: (giftId: string) => apiClient.coins.claimGift(giftId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: WALLET_QUERY_KEY });
      void queryClient.invalidateQueries({ queryKey: RECEIVED_QUERY_KEY });
    },
  });

  if (meQuery.isLoading) {
    return (
      <main id="main-content" className="mx-auto max-w-2xl px-4 py-16 text-center">
        <Spinner size={28} />
      </main>
    );
  }

  if (!isSignedIn) {
    return (
      <main id="main-content" className="mx-auto max-w-2xl px-4 py-16 text-center">
        <p className="mb-4 text-muted-foreground">{t("signInPrompt")}</p>
        <Link href="/login" className={buttonVariants()}>
          {t("signInAction")}
        </Link>
      </main>
    );
  }

  return (
    <main id="main-content" className="mx-auto max-w-2xl px-4 py-10">
      <h1 className="mb-2 flex items-center gap-2 text-2xl font-bold text-foreground">
        <CoinsIcon size={24} className="text-primary" />
        {t("title")}
      </h1>
      <p className="mb-6 text-muted-foreground">{t("subtitle")}</p>

      <section className="mb-8 flex items-center gap-4 rounded-xl border border-border bg-card p-6">
        <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-accent text-accent-foreground">
          <Wallet size={22} />
        </span>
        <span>
          <p className="text-sm text-muted-foreground">{t("balanceLabel")}</p>
          <p className="text-3xl font-bold text-foreground">
            {walletQuery.isSuccess ? walletQuery.data.balance : "—"}
          </p>
        </span>
      </section>

      <section className="mb-8 rounded-xl border border-border bg-card p-6">
        <h2 className="mb-3 flex items-center gap-2 font-semibold text-card-foreground">
          <ShoppingBag size={18} className="text-primary" />
          {t("buySectionTitle")}
        </h2>
        <div className="mb-3 flex flex-wrap gap-2">
          {QUICK_PICK_COIN_AMOUNTS.map((amount) => (
            <button
              key={amount}
              type="button"
              onClick={() => setPurchaseCoins(amount)}
              className={buttonVariants({
                variant: purchaseCoins === amount ? "primary" : "secondary",
                size: "sm",
              })}
            >
              {amount}
            </button>
          ))}
        </div>
        <div className="flex items-end gap-3">
          <Input
            type="number"
            label={t("amountInputLabel")}
            min={MIN_PURCHASE_COINS}
            value={purchaseCoins}
            onChange={(event) => setPurchaseCoins(Number(event.target.value))}
            className="max-w-40"
          />
          <Button
            disabled={purchaseCoins < MIN_PURCHASE_COINS}
            onClick={() => setIsConfirmOpen(true)}
          >
            {t("buyButton")}
          </Button>
        </div>
      </section>

      <section className="mb-8">
        <h2 className="mb-3 flex items-center gap-2 font-semibold text-foreground">
          <Gift size={18} className="text-primary" />
          {t("receivedTabLabel")}
        </h2>
        {received.isLoading && <Spinner size={24} />}
        {received.isError && <p className="text-destructive">{t("loadError")}</p>}
        {!received.isLoading && !received.isError && received.items.length === 0 && (
          <p className="text-muted-foreground">{t("emptyReceived")}</p>
        )}
        <ul className="flex flex-col gap-2">
          {received.items.map((gift) => (
            <ReceivedGiftRow
              key={gift.id}
              gift={gift}
              onClaim={() => claimMutation.mutate(gift.id)}
              isClaiming={claimMutation.isPending && claimMutation.variables === gift.id}
              claimLabel={t("claimButton")}
              claimedLabel={t("claimedLabel")}
            />
          ))}
        </ul>
        {received.hasNextPage && (
          <Button
            variant="secondary"
            className="mt-3"
            onClick={received.fetchNextPage}
            disabled={received.isFetchingNextPage}
          >
            {t("loadMore")}
          </Button>
        )}
      </section>

      <section>
        <h2 className="mb-3 flex items-center gap-2 font-semibold text-foreground">
          <Gift size={18} className="text-primary" />
          {t("sentTabLabel")}
        </h2>
        {sent.isLoading && <Spinner size={24} />}
        {sent.isError && <p className="text-destructive">{t("loadError")}</p>}
        {!sent.isLoading && !sent.isError && sent.items.length === 0 && (
          <p className="text-muted-foreground">{t("emptySent")}</p>
        )}
        <ul className="flex flex-col gap-2">
          {sent.items.map((gift) => (
            <li
              key={gift.id}
              className="flex items-center justify-between gap-3 rounded-xl border border-border bg-card p-3"
            >
              <span className="text-sm font-medium text-foreground">
                {gift.counterpartyNickname ?? "Member"}
              </span>
              <span className="flex items-center gap-1.5 text-sm text-muted-foreground">
                {gift.amount} —{" "}
                {gift.status === CoinGiftStatus.Claimed ? (
                  <>
                    <CheckCircle2 size={14} className="text-success" />
                    {t("claimedLabel")}
                  </>
                ) : (
                  <>
                    <Clock size={14} />
                    {t("pendingLabel")}
                  </>
                )}
              </span>
            </li>
          ))}
        </ul>
        {sent.hasNextPage && (
          <Button
            variant="secondary"
            className="mt-3"
            onClick={sent.fetchNextPage}
            disabled={sent.isFetchingNextPage}
          >
            {t("loadMore")}
          </Button>
        )}
      </section>

      <Dialog open={isConfirmOpen} onOpenChange={setIsConfirmOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ShoppingBag size={18} className="text-primary" />
              {t("confirmPurchaseTitle")}
            </DialogTitle>
            <DialogDescription>
              {t("confirmPurchaseDescription", { coins: purchaseCoins, price: purchaseCoins })}
            </DialogDescription>
          </DialogHeader>
          {initiateMutation.isError && (
            <p className="text-sm text-destructive" aria-live="polite">
              {t("initiateError")}
            </p>
          )}
          <DialogFooter>
            <Button variant="secondary" onClick={() => setIsConfirmOpen(false)}>
              {t("cancelButton")}
            </Button>
            <Button
              isLoading={initiateMutation.isPending}
              onClick={() => initiateMutation.mutate(purchaseCoins)}
            >
              {t("confirmButton")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </main>
  );
}

function ReceivedGiftRow({
  gift,
  onClaim,
  isClaiming,
  claimLabel,
  claimedLabel,
}: {
  gift: CoinGiftResult;
  onClaim: () => void;
  isClaiming: boolean;
  claimLabel: string;
  claimedLabel: string;
}) {
  return (
    <li className="flex items-center justify-between gap-3 rounded-xl border border-border bg-card p-3">
      <span className="min-w-0">
        <span className="block truncate font-medium text-foreground">
          {gift.counterpartyNickname ?? "Member"}
        </span>
        <span className="block text-sm text-muted-foreground">{gift.amount}</span>
      </span>
      {gift.status === CoinGiftStatus.Pending ? (
        <Button size="sm" isLoading={isClaiming} onClick={onClaim}>
          <CheckCircle2 size={15} />
          {claimLabel}
        </Button>
      ) : (
        <span className="flex items-center gap-1.5 text-sm text-muted-foreground">
          <CheckCircle2 size={14} className="text-success" />
          {claimedLabel}
        </span>
      )}
    </li>
  );
}
