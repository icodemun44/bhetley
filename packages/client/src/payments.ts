import type { NepalCity, PaymentStatus, SubscriptionPlan } from "@bhetly/types";
import type { ApiClientCore } from "./create-api-client.js";

export interface SubscriptionPlanOption {
  plan: SubscriptionPlan;
  priceNpr: number;
  periodDays: number;
}

export interface EsewaFormFields {
  amount: number;
  taxAmount: number;
  totalAmount: number;
  transactionUuid: string;
  productCode: string;
  productServiceCharge: number;
  productDeliveryCharge: number;
  successUrl: string;
  failureUrl: string;
  signedFieldNames: string;
  signature: string;
  formUrl: string;
}

export interface InitiatePaymentResult {
  transactionUuid: string;
  form: EsewaFormFields;
}

export interface PaymentCallbackResult {
  status: PaymentStatus;
  alreadyResolved: boolean;
}

export interface PaymentAttemptStatusResult {
  status: PaymentStatus;
  plan: SubscriptionPlan;
  amountNpr: number;
}

export interface SubscriptionStatusResult {
  isActive: boolean;
  plan: SubscriptionPlan | null;
  currentPeriodEnd: string | null;
  targetCity: NepalCity | null;
}

export function createPaymentsApi(client: ApiClientCore) {
  return {
    listPlans() {
      return client.get<{ plans: SubscriptionPlanOption[] }>("/payments/plans");
    },
    initiate(plan: SubscriptionPlan) {
      return client.post<InitiatePaymentResult>("/payments/initiate", { plan });
    },
    submitCallback(data: string) {
      return client.post<PaymentCallbackResult>("/payments/callback", { data });
    },
    getAttemptStatus(transactionUuid: string) {
      return client.get<PaymentAttemptStatusResult>(`/payments/attempts/${transactionUuid}`);
    },
    getSubscriptionStatus() {
      return client.get<SubscriptionStatusResult>("/payments/subscription");
    },
    setTargetCity(city: NepalCity | null) {
      return client.patch<{ targetCity: NepalCity | null }>("/payments/subscription/target-city", {
        city,
      });
    },
  };
}

export type PaymentsApi = ReturnType<typeof createPaymentsApi>;
