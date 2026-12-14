import type { ConversationPrompt, QuestTemplate } from "@prisma/client";
import { prisma } from "../../shared/prisma/client.js";
import { env } from "../../shared/config/env.js";

interface CachedList<T> {
  items: T[];
  expiresAt: number;
}

let templatesCache: CachedList<QuestTemplate> | null = null;
let promptsCache: CachedList<ConversationPrompt> | null = null;

export async function listActiveTemplates(): Promise<QuestTemplate[]> {
  if (templatesCache && Date.now() < templatesCache.expiresAt) return templatesCache.items;

  const items = await prisma.questTemplate.findMany({ where: { isActive: true } });
  templatesCache = { items, expiresAt: Date.now() + env.QUEST_CONTENT_CACHE_TTL_MS };
  return items;
}

export async function listActivePrompts(): Promise<ConversationPrompt[]> {
  if (promptsCache && Date.now() < promptsCache.expiresAt) return promptsCache.items;

  const items = await prisma.conversationPrompt.findMany({ where: { isActive: true } });
  promptsCache = { items, expiresAt: Date.now() + env.QUEST_CONTENT_CACHE_TTL_MS };
  return items;
}

export function invalidateQuestContentCache(): void {
  templatesCache = null;
  promptsCache = null;
}

export async function getRandomActivePrompt(): Promise<ConversationPrompt | null> {
  const prompts = await listActivePrompts();
  if (prompts.length === 0) return null;
  return prompts[Math.floor(Math.random() * prompts.length)] ?? null;
}
