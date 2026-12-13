import { randomInt } from "node:crypto";
import { ApiErrorCode, ParticipantKind, UserRole } from "@nepchat/types";
import {
  constantTimeEqual,
  encryptWithKey,
  hashForLookup,
  hashOtpCode,
  normalizeNepalPhone,
} from "@nepchat/utils";
import { AppError } from "../../shared/errors/app-error.js";
import { env } from "../../shared/config/env.js";
import { prisma } from "../../shared/prisma/client.js";
import { getOtpProvider } from "./otp-provider.js";
import { otpSendPerIpLimiter, otpSendPerPhoneLimiter } from "./otp-rate-limits.js";

const OTP_CODE_MIN = 100_000;
const OTP_CODE_MAX = 999_999;

function generateOtpCode(): string {
  return String(randomInt(OTP_CODE_MIN, OTP_CODE_MAX + 1));
}

export async function sendOtp(phone: string, ip: string): Promise<void> {
  const normalizedPhone = normalizeNepalPhone(phone);
  const phoneHash = hashForLookup(normalizedPhone, env.HASH_SECRET);

  if (!otpSendPerPhoneLimiter.consume(phoneHash).allowed) {
    throw AppError.rateLimited("Too many codes requested for this number. Try again later");
  }
  if (!otpSendPerIpLimiter.consume(ip).allowed) {
    throw AppError.rateLimited("Too many requests from this network. Try again later");
  }

  const code = generateOtpCode();
  const codeHash = hashOtpCode(code, env.HASH_SECRET);
  const expiresAt = new Date(Date.now() + env.OTP_TTL_SECONDS * 1000);

  await prisma.otpAttempt.create({ data: { phoneHash, codeHash, expiresAt } });
  await getOtpProvider().sendOtp(normalizedPhone, code);
}

async function isAdminBootstrapEligible(normalizedPhone: string): Promise<boolean> {
  if (!env.ADMIN_BOOTSTRAP_PHONE) return false;

  let bootstrapPhone: string;
  try {
    bootstrapPhone = normalizeNepalPhone(env.ADMIN_BOOTSTRAP_PHONE);
  } catch {
    return false;
  }
  if (bootstrapPhone !== normalizedPhone) return false;

  const existingAdminCount = await prisma.user.count({ where: { role: UserRole.Admin } });
  return existingAdminCount === 0;
}

async function upgradeGuestToUser(
  guestParticipantId: string,
  phoneHash: string,
  phoneEncrypted: string,
  role: UserRole,
  signupCountryCode: string | null,
) {
  return prisma.$transaction(async (tx) => {
    await tx.participant.update({
      where: { id: guestParticipantId },
      data: { kind: ParticipantKind.User },
    });

    return tx.user.create({
      data: {
        participantId: guestParticipantId,
        phoneHash,
        phoneEncrypted,
        role,
        signupCountryCode,
        tosAcceptedAt: new Date(),
        ageAttestedAt: new Date(),
      },
    });
  });
}

export interface VerifyOtpParams {
  phone: string;
  code: string;
  guestParticipantId: string;
  tosAccepted?: boolean;
  ageAttested?: boolean;
  signupCountryCode?: string | null;
}

export async function verifyOtp(params: VerifyOtpParams) {
  const normalizedPhone = normalizeNepalPhone(params.phone);
  const phoneHash = hashForLookup(normalizedPhone, env.HASH_SECRET);

  const attempt = await prisma.otpAttempt.findFirst({
    where: { phoneHash, consumedAt: null },
    orderBy: { createdAt: "desc" },
  });

  if (!attempt) {
    throw new AppError(
      ApiErrorCode.OtpInvalid,
      "Enter the code we just sent, or request a new one",
    );
  }
  if (attempt.expiresAt < new Date()) {
    throw new AppError(ApiErrorCode.OtpExpired, "This code has expired. Request a new one");
  }

  const reserved = await prisma.otpAttempt.updateMany({
    where: { id: attempt.id, consumedAt: null, attempts: { lt: env.OTP_MAX_ATTEMPTS } },
    data: { attempts: { increment: 1 } },
  });
  if (reserved.count === 0) {
    throw new AppError(
      ApiErrorCode.OtpAttemptsExhausted,
      "Too many incorrect attempts. Request a new code",
    );
  }

  const providedHash = hashOtpCode(params.code, env.HASH_SECRET);
  if (!constantTimeEqual(providedHash, attempt.codeHash)) {
    throw new AppError(ApiErrorCode.OtpInvalid, "That code doesn't match. Check and try again");
  }

  await prisma.otpAttempt.update({
    where: { id: attempt.id },
    data: { consumedAt: new Date() },
  });

  const existingUser = await prisma.user.findUnique({ where: { phoneHash } });
  if (existingUser) return existingUser;

  if (!params.tosAccepted || !params.ageAttested) {
    throw AppError.validation("Accept the Terms of Service and confirm your age to continue", {
      tosAccepted: params.tosAccepted ? [] : ["Required for a new account"],
      ageAttested: params.ageAttested ? [] : ["Required for a new account"],
    });
  }

  const phoneEncrypted = encryptWithKey(normalizedPhone, env.PHONE_ENCRYPTION_KEY);
  const role = (await isAdminBootstrapEligible(normalizedPhone)) ? UserRole.Admin : UserRole.Member;

  return upgradeGuestToUser(
    params.guestParticipantId,
    phoneHash,
    phoneEncrypted,
    role,
    params.signupCountryCode ?? null,
  );
}
