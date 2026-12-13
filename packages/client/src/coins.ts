import type { CoinGiftStatus, CursorPage, PaymentStatus } from "@nepchat/types";
import type { ApiClientCore } from "./create-api-client.js";
import type { EsewaFormFields } from "./payments.js";

export interface WalletResult {
  balance: number;
  claimableGiftCount: number;
}

export interface CoinGiftResult {
  id: string;
  amount: number;
  status: CoinGiftStatus;
  createdAt: string;
  claimedAt: string | null;
  counterpartyUserId: string;
  counterpartyNickname: string | null;
}

export interface SentGiftResult {
  id: string;
  amount: number;
  status: CoinGiftStatus;
}

export interface InitiateCoinPurchaseResult {
  transactionUuid: string;
  form: EsewaFormFields;
}

export interface CoinPurchaseCallbackResult {
  status: PaymentStatus;
  alreadyResolved: boolean;
}

export interface CoinPurchaseAttemptStatusResult {
  status: PaymentStatus;
  coins: number;
  amountNpr: number;
}

function cursorParams(cursor?: string | null): Record<string, string> {
  return cursor ? { cursor } : {};
}

export function createCoinsApi(client: ApiClientCore) {
  return {
    getWallet() {
      return client.get<WalletResult>("/coins/wallet");
    },
    listReceivedGifts(cursor?: string | null) {
      return client.get<CursorPage<CoinGiftResult>>("/coins/gifts/received", cursorParams(cursor));
    },
    listSentGifts(cursor?: string | null) {
      return client.get<CursorPage<CoinGiftResult>>("/coins/gifts/sent", cursorParams(cursor));
    },
    sendGiftToSession(chatSessionId: string, amount: number) {
      return client.post<SentGiftResult>("/coins/gifts", { chatSessionId, amount });
    },
    sendGiftToUser(recipientUserId: string, amount: number) {
      return client.post<SentGiftResult>("/coins/gifts", { recipientUserId, amount });
    },
    claimGift(giftId: string) {
      return client.post<SentGiftResult>(`/coins/gifts/${giftId}/claim`);
    },
    initiatePurchase(coins: number) {
      return client.post<InitiateCoinPurchaseResult>("/coins/purchases/initiate", { coins });
    },
    submitPurchaseCallback(data: string) {
      return client.post<CoinPurchaseCallbackResult>("/coins/purchases/callback", { data });
    },
    getPurchaseAttemptStatus(transactionUuid: string) {
      return client.get<CoinPurchaseAttemptStatusResult>(`/coins/purchases/${transactionUuid}`);
    },
  };
}

export type CoinsApi = ReturnType<typeof createCoinsApi>;
