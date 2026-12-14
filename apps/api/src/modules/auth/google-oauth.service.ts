import type { User } from "@prisma/client";
import { AccountStatus, ParticipantKind, UserRole } from "@bhetly/types";
import { encryptWithKey, hashForLookup } from "@bhetly/utils";
import { env } from "../../shared/config/env.js";
import { AppError } from "../../shared/errors/app-error.js";
import { prisma } from "../../shared/prisma/client.js";
import { createReferralCode, resolveReferrer } from "../referrals/referral.service.js";
import type { GoogleProfile } from "./google-oauth-provider.js";

async function isSuperAdminBootstrapEligible(email: string): Promise<boolean> {
  if (!env.ADMIN_BOOTSTRAP_EMAIL) return false;
  if (env.ADMIN_BOOTSTRAP_EMAIL.toLowerCase() !== email.toLowerCase()) return false;

  const existingSuperAdminCount = await prisma.user.count({
    where: { role: UserRole.SuperAdmin },
  });
  return existingSuperAdminCount === 0;
}

export async function findOrCreateUserFromGoogle(
  profile: GoogleProfile,
  guestParticipantId: string,
  signupCountryCode: string | null,
  referralCode: string | null = null,
): Promise<User> {
  const existingByGoogleId = await prisma.user.findUnique({
    where: { googleId: profile.googleId },
  });
  if (existingByGoogleId) {
    if (existingByGoogleId.status !== AccountStatus.Active) {
      throw AppError.forbidden("This account is no longer active. Contact support for help.");
    }
    return existingByGoogleId;
  }

  const existingByParticipant = await prisma.user.findUnique({
    where: { participantId: guestParticipantId },
  });
  if (existingByParticipant) {
    throw AppError.forbidden(
      "This browser is already signed in to a different account. Refresh the page and try again.",
    );
  }

  if (!profile.emailVerified) {
    throw AppError.forbidden("Your Google account's email is not verified");
  }

  const emailHash = hashForLookup(profile.email, env.HASH_SECRET);
  const emailEncrypted = encryptWithKey(profile.email, env.PII_ENCRYPTION_KEY);
  const role = (await isSuperAdminBootstrapEligible(profile.email))
    ? UserRole.SuperAdmin
    : UserRole.Member;

  return prisma.$transaction(async (tx) => {
    await tx.participant.update({
      where: { id: guestParticipantId },
      data: { kind: ParticipantKind.User },
    });

    const [newReferralCode, referredById] = await Promise.all([
      createReferralCode(tx),
      resolveReferrer(tx, referralCode),
    ]);

    return tx.user.create({
      data: {
        participantId: guestParticipantId,
        googleId: profile.googleId,
        emailHash,
        emailEncrypted,
        signupCountryCode,
        role,
        nickname: profile.name,
        tosAcceptedAt: new Date(),
        referralCode: newReferralCode,
        referredById,
      },
    });
  });
}
