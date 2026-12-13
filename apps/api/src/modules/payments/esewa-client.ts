import { z } from "zod";
import { logger } from "../../shared/logger.js";
import { getEsewaEndpoints, getEsewaProductCode } from "./esewa-config.js";

const statusResponseSchema = z.object({
  product_code: z.string(),
  transaction_uuid: z.string(),
  total_amount: z.coerce.number(),
  status: z.string(),
  ref_id: z.string().nullish(),
});

export interface EsewaStatusCheckResult {
  status: string;
  refId: string | null;
  totalAmount: number;
}

export async function checkEsewaTransactionStatus(
  transactionUuid: string,
  totalAmount: number,
): Promise<EsewaStatusCheckResult | null> {
  const { statusUrl } = getEsewaEndpoints();
  const url = new URL(statusUrl);
  url.searchParams.set("product_code", getEsewaProductCode());
  url.searchParams.set("total_amount", String(totalAmount));
  url.searchParams.set("transaction_uuid", transactionUuid);

  try {
    const response = await fetch(url, { method: "GET" });
    if (!response.ok) {
      logger.error(
        { status: response.status, transactionUuid },
        "esewa status check returned a non-ok response",
      );
      return null;
    }

    const body: unknown = await response.json();
    const parsed = statusResponseSchema.safeParse(body);
    if (!parsed.success) {
      logger.error(
        { transactionUuid },
        "esewa status check response did not match the expected shape",
      );
      return null;
    }

    return {
      status: parsed.data.status,
      refId: parsed.data.ref_id ?? null,
      totalAmount: parsed.data.total_amount,
    };
  } catch (error) {
    logger.error({ err: error, transactionUuid }, "esewa status check request failed");
    return null;
  }
}
