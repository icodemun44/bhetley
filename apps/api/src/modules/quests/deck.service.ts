import type { QuestAssignment } from "@prisma/client";
import { prisma } from "../../shared/prisma/client.js";
import { DAILY_QUEST_COUNT } from "./constants.js";
import { questCacheStore } from "./quest-cache.store.js";
import { listActiveTemplates } from "./quest-template.service.js";

function hashString(input: string): number {
  let hash = 0;
  for (let i = 0; i < input.length; i += 1) {
    hash = (Math.imul(hash, 31) + input.charCodeAt(i)) >>> 0;
  }
  return hash;
}

function mulberry32(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function selectDailyTemplateIds(
  activeTemplateIds: string[],
  userId: string,
  dateKey: string,
): string[] {
  const sorted = [...activeTemplateIds].sort();
  if (sorted.length <= DAILY_QUEST_COUNT) return sorted;

  const random = mulberry32(hashString(`${userId}:${dateKey}`));
  const pool = [...sorted];
  const picked: string[] = [];

  for (let i = 0; i < DAILY_QUEST_COUNT; i += 1) {
    const index = Math.floor(random() * pool.length);
    picked.push(pool[index] as string);
    pool.splice(index, 1);
  }

  return picked;
}

export async function assignDailyDeck(userId: string, dateKey: string): Promise<QuestAssignment[]> {
  const cachedIds = await questCacheStore.getDailyAssignmentIds(userId, dateKey);
  if (cachedIds) {
    const rows = await prisma.questAssignment.findMany({
      where: { userId, dateKey, templateId: { in: cachedIds } },
    });
    if (rows.length === cachedIds.length) return rows;
  }

  const existing = await prisma.questAssignment.findMany({ where: { userId, dateKey } });
  if (existing.length > 0) {
    await questCacheStore.setDailyAssignmentIds(
      userId,
      dateKey,
      existing.map((row) => row.templateId),
    );
    return existing;
  }

  const activeTemplates = await listActiveTemplates();
  if (activeTemplates.length === 0) return [];

  const templateIds = selectDailyTemplateIds(
    activeTemplates.map((template) => template.id),
    userId,
    dateKey,
  );

  await prisma.questAssignment.createMany({
    data: templateIds.map((templateId) => ({ userId, templateId, dateKey })),
    skipDuplicates: true,
  });

  const rows = await prisma.questAssignment.findMany({ where: { userId, dateKey } });
  await questCacheStore.setDailyAssignmentIds(
    userId,
    dateKey,
    rows.map((row) => row.templateId),
  );
  return rows;
}
