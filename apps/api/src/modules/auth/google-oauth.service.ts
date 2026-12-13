import type { User } from "@prisma/client";
import { ParticipantKind, UserRole } from "@nepchat/types";
import { encryptWithKey, hashForLookup } from "@nepchat/utils";
import { env } from "../../shared/config/env.js";
import { AppError } from "../../shared/errors/app-error.js";
import { prisma } from "../../shared/prisma/client.js";
import type { GoogleProfile } from "./google-oauth-provider.js";

export async function findOrCreateUserFromGoogle(
  profile: GoogleProfile,
  guestParticipantId: string,
  signupCountryCode: string | null,
): Promise<User> {
  const existingByGoogleId = await prisma.user.findUnique({
    where: { googleId: profile.googleId },
  });
  if (existingByGoogleId) return existingByGoogleId;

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
  const emailEncrypted = encryptWithKey(profile.email, env.PHONE_ENCRYPTION_KEY);

  return prisma.$transaction(async (tx) => {
    await tx.participant.update({
      where: { id: guestParticipantId },
      data: { kind: ParticipantKind.User },
    });

    return tx.user.create({
      data: {
        participantId: guestParticipantId,
        googleId: profile.googleId,
        emailHash,
        emailEncrypted,
        signupCountryCode,
        role: UserRole.Member,
        nickname: profile.name,
        tosAcceptedAt: new Date(),
        ageAttestedAt: new Date(),
      },
    });
  });
}
