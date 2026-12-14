import { PrismaClient } from "@prisma/client";
import { BadgeKind, PromptCategory, QuestCategory } from "@bhetly/types";

const prisma = new PrismaClient();

const QUEST_TEMPLATES = [
  {
    id: "seed-quest-session-1",
    category: QuestCategory.SessionCount,
    titleKey: "quests.template.sessionCount1.title",
    descriptionKey: "quests.template.sessionCount1.description",
    targetCount: 3,
    xpReward: 30,
    coinReward: 10,
  },
  {
    id: "seed-quest-session-2",
    category: QuestCategory.SessionCount,
    titleKey: "quests.template.sessionCount2.title",
    descriptionKey: "quests.template.sessionCount2.description",
    targetCount: 5,
    xpReward: 50,
    coinReward: 20,
  },
  {
    id: "seed-quest-duration-1",
    category: QuestCategory.Duration,
    titleKey: "quests.template.duration1.title",
    descriptionKey: "quests.template.duration1.description",
    targetCount: 600,
    xpReward: 40,
    coinReward: 15,
  },
  {
    id: "seed-quest-distinct-1",
    category: QuestCategory.DistinctPartners,
    titleKey: "quests.template.distinctPartners1.title",
    descriptionKey: "quests.template.distinctPartners1.description",
    targetCount: 3,
    xpReward: 60,
    coinReward: 25,
  },
] as const;

const CONVERSATION_PROMPTS = [
  {
    id: "seed-prompt-culture-1",
    category: PromptCategory.Culture,
    textKey: "quests.prompt.culture1",
  },
  {
    id: "seed-prompt-local-1",
    category: PromptCategory.Local,
    textKey: "quests.prompt.local1",
  },
  {
    id: "seed-prompt-debate-1",
    category: PromptCategory.Debate,
    textKey: "quests.prompt.debate1",
  },
  {
    id: "seed-prompt-icebreaker-1",
    category: PromptCategory.Icebreaker,
    textKey: "quests.prompt.icebreaker1",
  },
] as const;

const BADGE_DEFINITIONS = [
  {
    id: "seed-badge-level-5",
    kind: BadgeKind.Milestone,
    titleKey: "quests.badge.level5.title",
    descriptionKey: "quests.badge.level5.description",
    iconKey: "quests.badge.level5.icon",
    requirement: { type: "LEVEL", value: 5 },
  },
  {
    id: "seed-badge-streak-7",
    kind: BadgeKind.Streak,
    titleKey: "quests.badge.streak7.title",
    descriptionKey: "quests.badge.streak7.description",
    iconKey: "quests.badge.streak7.icon",
    requirement: { type: "STREAK_DAYS", value: 7 },
  },
  {
    id: "seed-badge-founding-member",
    kind: BadgeKind.Custom,
    titleKey: "quests.badge.foundingMember.title",
    descriptionKey: "quests.badge.foundingMember.description",
    iconKey: "quests.badge.foundingMember.icon",
    requirement: null,
  },
] as const;

async function seedQuestTemplates(): Promise<void> {
  for (const template of QUEST_TEMPLATES) {
    await prisma.questTemplate.upsert({
      where: { id: template.id },
      create: template,
      update: template,
    });
  }
}

async function seedConversationPrompts(): Promise<void> {
  for (const prompt of CONVERSATION_PROMPTS) {
    await prisma.conversationPrompt.upsert({
      where: { id: prompt.id },
      create: prompt,
      update: prompt,
    });
  }
}

async function seedBadgeDefinitions(): Promise<void> {
  for (const badge of BADGE_DEFINITIONS) {
    await prisma.badgeDefinition.upsert({
      where: { id: badge.id },
      create: badge,
      update: badge,
    });
  }
}

async function seed(): Promise<void> {
  await seedQuestTemplates();
  await seedConversationPrompts();
  await seedBadgeDefinitions();
  process.stdout.write("seeded quest templates, conversation prompts, and badge definitions\n");
}

seed()
  .catch((error: unknown) => {
    process.stderr.write(`${String(error)}\n`);
    process.exitCode = 1;
  })
  .finally(() => {
    void prisma.$disconnect();
  });
