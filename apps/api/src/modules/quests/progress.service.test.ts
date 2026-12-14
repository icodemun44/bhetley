import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { ChatMode, ParticipantKind, QuestCategory, SessionEndReason } from "@bhetly/types";
import { hashForLookup } from "@bhetly/utils";
import { prisma } from "../../shared/prisma/client.js";
import { env } from "../../shared/config/env.js";
import type { AppSocketServer } from "../../shared/socket/types.js";
import { recordSessionEvent } from "./progress.service.js";

const TEMPLATE_ID = "test-progress-session-count";
const createdParticipantIds: string[] = [];
const createdUserIds: string[] = [];

beforeAll(async () => {
  await prisma.questTemplate.create({
    data: {
      id: TEMPLATE_ID,
      category: QuestCategory.SessionCount,
      titleKey: "test.progress.session-count",
      descriptionKey: "test.progress.session-count",
      targetCount: 1,
      xpReward: 10,
      coinReward: 0,
    },
  });
});

afterAll(async () => {
  await prisma.questAssignment.deleteMany({ where: { userId: { in: createdUserIds } } });
  await prisma.userProgress.deleteMany({ where: { userId: { in: createdUserIds } } });
  await prisma.questTemplate.deleteMany({ where: { id: TEMPLATE_ID } });
  await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
  await prisma.participant.deleteMany({ where: { id: { in: createdParticipantIds } } });
});

async function createTestUser(label: string): Promise<{ userId: string; participantId: string }> {
  const participant = await prisma.participant.create({ data: { kind: ParticipantKind.User } });
  createdParticipantIds.push(participant.id);

  const phone = `+977-progress-${participant.id}`;
  const user = await prisma.user.create({
    data: {
      participantId: participant.id,
      phoneHash: hashForLookup(phone, env.HASH_SECRET),
      phoneEncrypted: "encrypted",
      nickname: label,
    },
  });
  createdUserIds.push(user.id);

  return { userId: user.id, participantId: participant.id };
}

const noopIo = {} as AppSocketServer;

describe("recordSessionEvent — end-reason exclusion", () => {
  it.each([SessionEndReason.Reported, SessionEndReason.ModerationBlocked])(
    "grants no quest credit to either side when the session ends with reason %s",
    async (reason) => {
      const userA = await createTestUser("progress-test-a");
      const userB = await createTestUser("progress-test-b");
      const connectedAt = new Date(Date.now() - 5 * 60 * 1000);

      await recordSessionEvent(
        {
          mode: ChatMode.Text,
          reason,
          connectedAt,
          endedAt: new Date(),
          participantIdA: userA.participantId,
          userIdA: userA.userId,
          socketIdA: "socket-a",
          participantIdB: userB.participantId,
          userIdB: userB.userId,
          socketIdB: "socket-b",
        },
        noopIo,
      );

      const assignmentCount = await prisma.questAssignment.count({
        where: { userId: { in: [userA.userId, userB.userId] } },
      });
      expect(assignmentCount).toBe(0);
    },
  );
});
