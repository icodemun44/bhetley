"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Coins } from "lucide-react";
import { ParticipantKind } from "@nepchat/types";
import { Badge } from "@nepchat/design-system";
import { apiClient } from "@/lib/api-client";

const WALLET_POLL_MS = 45_000;

export function CoinBalanceBadge() {
  const meQuery = useQuery({ queryKey: ["me"], queryFn: () => apiClient.auth.me() });
  const isSignedIn = meQuery.data?.kind === ParticipantKind.User;

  const walletQuery = useQuery({
    queryKey: ["coins", "wallet"],
    queryFn: () => apiClient.coins.getWallet(),
    enabled: isSignedIn,
    staleTime: WALLET_POLL_MS,
    refetchInterval: WALLET_POLL_MS,
  });

  if (!isSignedIn || !walletQuery.isSuccess) return null;

  return (
    <Link href="/coins" className="relative inline-flex">
      <Badge>
        <Coins size={13} />
        {walletQuery.data.balance}
      </Badge>
      {walletQuery.data.claimableGiftCount > 0 && (
        <span className="absolute -top-1 -right-1 size-2 rounded-full bg-destructive" />
      )}
    </Link>
  );
}
