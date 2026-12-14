export const QUEST_TEMPLATES_QUERY_KEY = ["admin-quest-templates"];
export const CONVERSATION_PROMPTS_QUERY_KEY = ["admin-conversation-prompts"];
export const BADGE_DEFINITIONS_QUERY_KEY = ["admin-badge-definitions"];
export const QUEST_SEASONS_QUERY_KEY = ["admin-quest-seasons"];

export const QUEST_CATEGORIES = [
  "SESSION_COUNT",
  "DURATION",
  "DISTINCT_PARTNERS",
  "TEXT_MESSAGE",
  "SOCIAL",
];
export const PROMPT_CATEGORIES = ["CULTURE", "LOCAL", "DEBATE", "ICEBREAKER"];
export const BADGE_KINDS = ["MILESTONE", "STREAK", "SEASONAL", "CUSTOM"];
export const BADGE_SHAPES = ["CIRCLE", "HEXAGON", "SHIELD", "STAR", "ROUNDED_SQUARE"] as const;

export const selectClassName =
  "w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground";
