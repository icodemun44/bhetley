import { signHmacSha256, verifyHmacSha256 } from "@nepchat/utils";
import { z } from "zod";
import { getEsewaSecretKey } from "./esewa-config.js";

export const ESEWA_SIGNED_FIELD_NAMES = "total_amount,transaction_uuid,product_code";

export interface EsewaSignedFields {
  totalAmount: number;
  transactionUuid: string;
  productCode: string;
}

function buildSignaturePayload(fields: EsewaSignedFields): string {
  return `total_amount=${fields.totalAmount},transaction_uuid=${fields.transactionUuid},product_code=${fields.productCode}`;
}

export function signEsewaFields(fields: EsewaSignedFields): string {
  return signHmacSha256(buildSignaturePayload(fields), getEsewaSecretKey());
}

export function verifyEsewaSignature(fields: EsewaSignedFields, signature: string): boolean {
  return verifyHmacSha256(buildSignaturePayload(fields), signature, getEsewaSecretKey());
}

export const esewaCallbackPayloadSchema = z.object({
  transaction_code: z.string().min(1),
  status: z.string().min(1),
  total_amount: z.string().min(1),
  transaction_uuid: z.string().min(1),
  product_code: z.string().min(1),
  signed_field_names: z.string().min(1),
  signature: z.string().min(1),
  ref_id: z.string().optional(),
});

export type EsewaCallbackPayload = z.infer<typeof esewaCallbackPayloadSchema>;

const REQUIRED_CALLBACK_SIGNED_FIELDS = [
  "total_amount",
  "transaction_uuid",
  "product_code",
] as const;

export function verifyEsewaCallbackSignature(payload: EsewaCallbackPayload): boolean {
  const fieldNames = payload.signed_field_names.split(",").map((name) => name.trim());
  if (!REQUIRED_CALLBACK_SIGNED_FIELDS.every((required) => fieldNames.includes(required))) {
    return false;
  }

  const payloadRecord: Record<string, string | undefined> = payload;
  const parts: string[] = [];
  for (const field of fieldNames) {
    const value = payloadRecord[field];
    if (typeof value !== "string") return false;
    parts.push(`${field}=${value}`);
  }

  return verifyHmacSha256(parts.join(","), payload.signature, getEsewaSecretKey());
}

export function callbackTotalAmountMatches(
  payload: EsewaCallbackPayload,
  amountNpr: number,
): boolean {
  return Number(payload.total_amount) === amountNpr;
}

export function decodeEsewaCallbackData(encoded: string): EsewaCallbackPayload | null {
  let json: string;
  try {
    json = Buffer.from(encoded, "base64").toString("utf8");
  } catch {
    return null;
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    return null;
  }

  const result = esewaCallbackPayloadSchema.safeParse(parsed);
  return result.success ? result.data : null;
}

export const ESEWA_COMPLETE_STATUS = "COMPLETE";
