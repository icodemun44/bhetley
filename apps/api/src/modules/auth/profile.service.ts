import type { User } from "@prisma/client";
import { prisma } from "../../shared/prisma/client.js";
import type { UpdateProfileInput } from "./schemas.js";

export async function updateProfile(userId: string, input: UpdateProfileInput): Promise<User> {
  return prisma.user.update({
    where: { id: userId },
    data: {
      ...(input.nickname !== undefined ? { nickname: input.nickname } : {}),
      ...(input.allowFollow !== undefined ? { allowFollow: input.allowFollow } : {}),
    },
  });
}
