import type { NepalCity, ApiResponse } from "@bhetly/types";
import type { ApiClientCore } from "./create-api-client.js";
import { ApiRequestError } from "./api-error.js";

export interface TodayQuest {
  id: string;
  templateId: string;
  titleKey: string | null;
  descriptionKey: string | null;
  progressCount: number;
  targetCount: number;
  completedAt: string | null;
}

export interface TodayBadge {
  id: string;
  badgeDefinitionId: string;
  titleKey: string;
  iconKey: string;
  shape: BadgeShape | null;
  backgroundColor: string | null;
  borderColor: string | null;
  iconName: string | null;
  imageUrl: string | null;
  awardedAt: string;
  equippedAt: string | null;
}

export interface TodayQuestsResult {
  dateKey: string;
  quests: TodayQuest[];
  level: number;
  totalXp: number;
  currentStreakDays: number;
  longestStreakDays: number;
  streakFreezesAvailable: number;
  badges: TodayBadge[];
}

export interface FriendLeaderboardEntry {
  userId: string;
  nickname: string | null;
  level: number;
  totalXp: number;
  rank: number;
  isSelf: boolean;
}

export interface CityAggregate {
  city: NepalCity;
  activeQuesterCount: number;
  totalXp: number;
  averageLevel: number;
}

export interface QuestTemplate {
  id: string;
  category: string;
  titleKey: string;
  descriptionKey: string;
  targetCount: number;
  xpReward: number;
  coinReward: number;
  premiumCoinBonus: number;
  seasonId: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface QuestTemplateInput {
  category: string;
  titleKey: string;
  descriptionKey: string;
  targetCount: number;
  xpReward: number;
  coinReward: number;
  premiumCoinBonus?: number;
  seasonId?: string | null;
  isActive?: boolean;
}

export interface ConversationPrompt {
  id: string;
  category: string;
  textKey: string;
  interest: string | null;
  city: NepalCity | null;
  seasonId: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ConversationPromptInput {
  category: string;
  textKey: string;
  interest?: string | null;
  city?: NepalCity | null;
  seasonId?: string | null;
  isActive?: boolean;
}

export type BadgeShape = "CIRCLE" | "HEXAGON" | "SHIELD" | "STAR" | "ROUNDED_SQUARE";

export interface BadgeDefinition {
  id: string;
  kind: string;
  titleKey: string;
  descriptionKey: string;
  iconKey: string;
  requirement: { type: "LEVEL" | "STREAK_DAYS"; value: number } | null;
  seasonId: string | null;
  isActive: boolean;
  shape: BadgeShape | null;
  backgroundColor: string | null;
  borderColor: string | null;
  iconName: string | null;
  imageUrl: string | null;
  designConfig: Record<string, unknown> | null;
  createdAt: string;
  updatedAt: string;
}

export interface BadgeDefinitionInput {
  kind: string;
  titleKey: string;
  descriptionKey: string;
  iconKey: string;
  requirement?: { type: "LEVEL" | "STREAK_DAYS"; value: number } | null;
  seasonId?: string | null;
  isActive?: boolean;
  shape?: BadgeShape | null;
  backgroundColor?: string | null;
  borderColor?: string | null;
  iconName?: string | null;
  imageUrl?: string | null;
  designConfig?: Record<string, unknown> | null;
}

export interface QuestSeason {
  id: string;
  titleKey: string;
  startDate: string;
  endDate: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface QuestSeasonInput {
  titleKey: string;
  startDate: string;
  endDate: string;
  isActive?: boolean;
}

export function createQuestsApi(client: ApiClientCore) {
  return {
    getToday() {
      return client.get<TodayQuestsResult>("/quests/today");
    },
    getFriendLeaderboard() {
      return client.get<{ entries: FriendLeaderboardEntry[] }>("/quests/leaderboard/friends");
    },
    getCityAggregate(city: NepalCity) {
      return client.get<CityAggregate>(`/quests/leaderboard/city/${city}`);
    },
    setLeaderboardOptIn(optIn: boolean) {
      return client.patch<{ optIn: boolean }>("/quests/leaderboard/opt-in", { optIn });
    },
    equipBadge(badgeAwardId: string | null) {
      return client.patch<{ badgeAwardId: string | null }>("/quests/badges/equip", {
        badgeAwardId,
      });
    },
  };
}

export function createQuestsAdminApi(client: ApiClientCore) {
  return {
    listTemplates() {
      return client.get<QuestTemplate[]>("/admin/quests/templates");
    },
    createTemplate(input: QuestTemplateInput) {
      return client.post<QuestTemplate>("/admin/quests/templates", input);
    },
    updateTemplate(id: string, input: Partial<QuestTemplateInput>) {
      return client.patch<QuestTemplate>(`/admin/quests/templates/${id}`, input);
    },
    listPrompts() {
      return client.get<ConversationPrompt[]>("/admin/quests/prompts");
    },
    createPrompt(input: ConversationPromptInput) {
      return client.post<ConversationPrompt>("/admin/quests/prompts", input);
    },
    updatePrompt(id: string, input: Partial<ConversationPromptInput>) {
      return client.patch<ConversationPrompt>(`/admin/quests/prompts/${id}`, input);
    },
    listBadges() {
      return client.get<BadgeDefinition[]>("/admin/quests/badges");
    },
    createBadge(input: BadgeDefinitionInput) {
      return client.post<BadgeDefinition>("/admin/quests/badges", input);
    },
    updateBadge(id: string, input: Partial<BadgeDefinitionInput>) {
      return client.patch<BadgeDefinition>(`/admin/quests/badges/${id}`, input);
    },
    async uploadBadgeImage(file: File): Promise<{ url: string }> {
      const formData = new FormData();
      formData.append("image", file);
      const response = await client.raw.post<ApiResponse<{ url: string }>>(
        "/admin/quests/badges/upload-image",
        formData,
      );
      if (response.data.error !== null) {
        throw new ApiRequestError(response.data.error, response.status);
      }
      return response.data.data;
    },
    listSeasons() {
      return client.get<QuestSeason[]>("/admin/quests/seasons");
    },
    createSeason(input: QuestSeasonInput) {
      return client.post<QuestSeason>("/admin/quests/seasons", input);
    },
    updateSeason(id: string, input: Partial<QuestSeasonInput>) {
      return client.patch<QuestSeason>(`/admin/quests/seasons/${id}`, input);
    },
  };
}

export type QuestsApi = ReturnType<typeof createQuestsApi>;
export type QuestsAdminApi = ReturnType<typeof createQuestsAdminApi>;
