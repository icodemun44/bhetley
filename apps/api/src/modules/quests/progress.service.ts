import type { Prisma, QuestAssignment, QuestTemplate } from "@prisma/client";
import {
  QuestCategory,
  ServerSocketEvent,
  type ChatMode,
  type SessionEndReason,
} from "@bhetly/types";
import { getNepalDateKey } from "@bhetly/utils";
import { prisma } from "../../shared/prisma/client.js";
import { logger } from "../../shared/logger.js";
import type { AppSocketServer } from "../../shared/socket/types.js";
import { MIN_SESSION_DURATION_FOR_QUEST_SECONDS, QUEST_EXCLUDED_END_REASONS } from "./constants.js";
import { assignDailyDeck } from "./deck.service.js";
import { payoutQuestReward } from "./coin-reward.service.js";
import { getLevelProgress } from "./xp-curve.js";
import { applyActivityForDay, type StreakState } from "./streak.js";
import { evaluateBadges } from "./badge.service.js";
import { hasActiveSubscription } from "../usage/subscription.service.js";
import { syncLeaderboardScore } from "./leaderboard.service.js";

export interface SessionQuestEventInput {
  mode: ChatMode;
  reason: SessionEndReason;
  connectedAt: Date | null;
  endedAt: Date;
  participantIdA: string;
  userIdA: string | null;
  socketIdA: string;
  participantIdB: string;
  userIdB: string | null;
  socketIdB: string;
}

interface ProgressDelta {
  progressDelta: number;
  progressData?: Prisma.InputJsonValue;
}

type IncrementComputer = (
  template: QuestTemplate,
  assignment: QuestAssignment,
) => ProgressDelta | null;

function computeSessionIncrement(
  category: QuestCategory,
  assignment: QuestAssignment,
  partnerParticipantId: string,
): ProgressDelta | null {
  if (category === QuestCategory.SessionCount) {
    return { progressDelta: 1 };
  }

  if (category === QuestCategory.DistinctPartners) {
    const existing = assignment.progressData as { partnerParticipantIds?: string[] } | null;
    const seen = new Set(existing?.partnerParticipantIds ?? []);
    if (seen.has(partnerParticipantId)) return { progressDelta: 0 };
    seen.add(partnerParticipantId);
    return { progressDelta: 1, progressData: { partnerParticipantIds: [...seen] } };
  }

  return null;
}

async function addXp(
  tx: Prisma.TransactionClient,
  userId: string,
  xpReward: number,
): Promise<{ leveledUp: boolean; level: number; totalXp: number }> {
  const existing = await tx.userProgress.findUnique({ where: { userId } });

  if (xpReward <= 0) {
    return {
      leveledUp: false,
      level: existing?.level ?? 1,
      totalXp: existing?.totalXp ?? 0,
    };
  }

  const previousLevel = existing?.level ?? 1;
  const totalXp = (existing?.totalXp ?? 0) + xpReward;
  const { level } = getLevelProgress(totalXp);

  await tx.userProgress.upsert({
    where: { userId },
    create: { userId, totalXp, level },
    update: { totalXp, level },
  });

  return { leveledUp: level > previousLevel, level, totalXp };
}

async function applyProgressIncrement(
  userId: string,
  assignment: QuestAssignment,
  template: QuestTemplate,
  increment: ProgressDelta,
  io: AppSocketServer,
  socketId: string,
): Promise<void> {
  if (increment.progressDelta === 0 && !increment.progressData) return;

  const newProgressCount = assignment.progressCount + increment.progressDelta;
  const willComplete = !assignment.completedAt && newProgressCount >= template.targetCount;
  const isPremium = willComplete ? await hasActiveSubscription(userId) : false;
  const coinReward = template.coinReward + (isPremium ? template.premiumCoinBonus : 0);

  const result = await prisma.$transaction(async (tx) => {
    const justCompleted = !assignment.completedAt && newProgressCount >= template.targetCount;

    const updated = await tx.questAssignment.update({
      where: { id: assignment.id },
      data: {
        progressCount: newProgressCount,
        ...(increment.progressData ? { progressData: increment.progressData } : {}),
        ...(justCompleted ? { completedAt: new Date(), rewardedAt: new Date() } : {}),
      },
    });

    let xpResult: { leveledUp: boolean; level: number; totalXp: number } | null = null;
    if (justCompleted) {
      await payoutQuestReward(tx, userId, coinReward);
      xpResult = await addXp(tx, userId, template.xpReward);
    }

    return { updated, justCompleted, xpResult };
  });

  io.to(socketId).emit(ServerSocketEvent.QuestProgressUpdated, {
    questAssignmentId: result.updated.id,
    progressCount: result.updated.progressCount,
    targetCount: template.targetCount,
  });

  if (result.justCompleted) {
    io.to(socketId).emit(ServerSocketEvent.QuestCompleted, {
      questAssignmentId: result.updated.id,
      xpReward: template.xpReward,
      coinReward,
    });

    if (result.xpResult?.leveledUp) {
      io.to(socketId).emit(ServerSocketEvent.LevelUp, {
        level: result.xpResult.level,
        totalXp: result.xpResult.totalXp,
      });
    }

    if (result.xpResult) {
      void syncLeaderboardScore(userId, result.xpResult.totalXp);
    }
  }
}

async function applyStreakForDay(userId: string, dateKey: string): Promise<void> {
  const existing = await prisma.userProgress.findUnique({ where: { userId } });
  if (existing?.lastActivityDateKey === dateKey) return;

  const state: StreakState = {
    currentStreakDays: existing?.currentStreakDays ?? 0,
    longestStreakDays: existing?.longestStreakDays ?? 0,
    lastActivityDateKey: existing?.lastActivityDateKey ?? null,
    streakFreezesAvailable: existing?.streakFreezesAvailable ?? 0,
    lastFreezeGrantDateKey: existing?.lastFreezeGrantDateKey ?? null,
  };
  const next = applyActivityForDay(state, dateKey);

  await prisma.userProgress.upsert({
    where: { userId },
    create: { userId, ...next },
    update: next,
  });
}

async function applyQuestSignal(
  userId: string,
  socketId: string,
  computeIncrement: IncrementComputer,
  io: AppSocketServer,
): Promise<void> {
  const dateKey = getNepalDateKey();
  const assignments = await assignDailyDeck(userId, dateKey);
  const eligible = assignments.filter((assignment) => !assignment.completedAt);

  if (eligible.length > 0) {
    const templates = await prisma.questTemplate.findMany({
      where: { id: { in: eligible.map((assignment) => assignment.templateId) } },
    });
    const templateById = new Map(templates.map((template) => [template.id, template]));

    for (const assignment of eligible) {
      const template = templateById.get(assignment.templateId);
      if (!template) continue;

      const increment = computeIncrement(template, assignment);
      if (!increment) continue;

      await applyProgressIncrement(userId, assignment, template, increment, io, socketId);
    }
  }

  await applyStreakForDay(userId, dateKey);
  await evaluateBadges(userId, io, socketId);
}

async function applySessionSignal(
  userId: string,
  socketId: string,
  partnerParticipantId: string,
  io: AppSocketServer,
): Promise<void> {
  await applyQuestSignal(
    userId,
    socketId,
    (template, assignment) =>
      computeSessionIncrement(template.category, assignment, partnerParticipantId),
    io,
  );
}

export async function recordSessionEvent(
  input: SessionQuestEventInput,
  io: AppSocketServer,
): Promise<void> {
  try {
    if (!input.connectedAt) return;
    if (QUEST_EXCLUDED_END_REASONS.has(input.reason)) return;

    const durationSeconds = Math.floor(
      (input.endedAt.getTime() - input.connectedAt.getTime()) / 1000,
    );
    if (durationSeconds < MIN_SESSION_DURATION_FOR_QUEST_SECONDS) return;

    if (input.userIdA) {
      await applySessionSignal(input.userIdA, input.socketIdA, input.participantIdB, io);
    }
    if (input.userIdB) {
      await applySessionSignal(input.userIdB, input.socketIdB, input.participantIdA, io);
    }
  } catch (error) {
    logger.error({ err: error }, "quests: failed to record session event");
  }
}

export async function recordDurationEvent(
  userId: string | null,
  elapsedSeconds: number,
  socketId: string,
  io: AppSocketServer,
): Promise<void> {
  if (!userId || elapsedSeconds <= 0) return;

  try {
    await applyQuestSignal(
      userId,
      socketId,
      (template) =>
        template.category === QuestCategory.Duration ? { progressDelta: elapsedSeconds } : null,
      io,
    );
  } catch (error) {
    logger.error({ err: error }, "quests: failed to record duration event");
  }
}
