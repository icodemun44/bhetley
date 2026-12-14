import { hashForLookup } from "@nepchat/utils";
import { env } from "../../shared/config/env.js";
import { AppError } from "../../shared/errors/app-error.js";
import { prisma } from "../../shared/prisma/client.js";

export interface GrantTargetUser {
  id: string;
  participantId: string;
}

export async function resolveUserByEmailOrThrow(email: string): Promise<GrantTargetUser> {
  const emailHash = hashForLookup(email.trim().toLowerCase(), env.HASH_SECRET);
  const user = await prisma.user.findUnique({
    where: { emailHash },
    select: { id: true, participantId: true },
  });
  if (!user) throw AppError.notFound("No user with that email");
  return user;
}
