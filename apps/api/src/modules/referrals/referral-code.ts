import { randomInt } from "node:crypto";
import type { Prisma } from "@prisma/client";
import { ApiErrorCode } from "@bhetly/types";
import { AppError } from "../../shared/errors/app-error.js";
import {
  REFERRAL_CODE_ALPHABET,
  REFERRAL_CODE_GENERATION_MAX_ATTEMPTS,
  REFERRAL_CODE_LENGTH,
} from "./constants.js";

export function generateReferralCode(): string {
  let code = "";
  for (let i = 0; i < REFERRAL_CODE_LENGTH; i++) {
    code += REFERRAL_CODE_ALPHABET[randomInt(REFERRAL_CODE_ALPHABET.length)];
  }
  return code;
}

export async function generateUniqueReferralCode(tx: Prisma.TransactionClient): Promise<string> {
  for (let attempt = 0; attempt < REFERRAL_CODE_GENERATION_MAX_ATTEMPTS; attempt++) {
    const candidate = generateReferralCode();
    const existing = await tx.user.findUnique({
      where: { referralCode: candidate },
      select: { id: true },
    });
    if (!existing) return candidate;
  }
  throw new AppError(ApiErrorCode.Internal, "Could not generate a unique referral code");
}
