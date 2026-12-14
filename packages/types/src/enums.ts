export const ParticipantKind = {
  Guest: "GUEST",
  User: "USER",
} as const;
export type ParticipantKind = (typeof ParticipantKind)[keyof typeof ParticipantKind];

export const UserRole = {
  Member: "MEMBER",
  Admin: "ADMIN",
  SuperAdmin: "SUPER_ADMIN",
} as const;
export type UserRole = (typeof UserRole)[keyof typeof UserRole];

export const AuditAction = {
  PlatformConfigUpdated: "PLATFORM_CONFIG_UPDATED",
  AdminInviteSent: "ADMIN_INVITE_SENT",
  AdminInviteRevoked: "ADMIN_INVITE_REVOKED",
  AdminInviteAccepted: "ADMIN_INVITE_ACCEPTED",
  UserSuspended: "USER_SUSPENDED",
  UserBanned: "USER_BANNED",
  UserReinstated: "USER_REINSTATED",
  ReportStatusChanged: "REPORT_STATUS_CHANGED",
  SubscriptionGranted: "SUBSCRIPTION_GRANTED",
  CoinsGranted: "COINS_GRANTED",
  BonusTimeGranted: "BONUS_TIME_GRANTED",
  QuestTemplateUpdated: "QUEST_TEMPLATE_UPDATED",
  PromptUpdated: "PROMPT_UPDATED",
  BadgeDefinitionUpdated: "BADGE_DEFINITION_UPDATED",
  BadgeGranted: "BADGE_GRANTED",
  QuestSeasonUpdated: "QUEST_SEASON_UPDATED",
} as const;
export type AuditAction = (typeof AuditAction)[keyof typeof AuditAction];

export const AuditTargetType = {
  PlatformConfig: "PLATFORM_CONFIG",
  AdminInvite: "ADMIN_INVITE",
  User: "USER",
  Report: "REPORT",
  QuestTemplate: "QUEST_TEMPLATE",
  Prompt: "PROMPT",
  BadgeDefinition: "BADGE_DEFINITION",
  QuestSeason: "QUEST_SEASON",
} as const;
export type AuditTargetType = (typeof AuditTargetType)[keyof typeof AuditTargetType];

export const AccountStatus = {
  Active: "ACTIVE",
  Suspended: "SUSPENDED",
  Banned: "BANNED",
  Deleted: "DELETED",
} as const;
export type AccountStatus = (typeof AccountStatus)[keyof typeof AccountStatus];

export const ChatMode = {
  Video: "VIDEO",
  Text: "TEXT",
} as const;
export type ChatMode = (typeof ChatMode)[keyof typeof ChatMode];

export const SessionEndReason = {
  Skipped: "SKIPPED",
  PeerDisconnected: "PEER_DISCONNECTED",
  TimeLimitReached: "TIME_LIMIT_REACHED",
  Reported: "REPORTED",
  ModerationBlocked: "MODERATION_BLOCKED",
  ServerShutdown: "SERVER_SHUTDOWN",
  ConnectionFailed: "CONNECTION_FAILED",
} as const;
export type SessionEndReason = (typeof SessionEndReason)[keyof typeof SessionEndReason];

export const SponsorBannerSlot = {
  Lobby: "LOBBY",
  Chat: "CHAT",
} as const;
export type SponsorBannerSlot = (typeof SponsorBannerSlot)[keyof typeof SponsorBannerSlot];

export const ReportReason = {
  Nudity: "NUDITY",
  SexualContent: "SEXUAL_CONTENT",
  Harassment: "HARASSMENT",
  Violence: "VIOLENCE",
  SuspectedMinor: "SUSPECTED_MINOR",
  Spam: "SPAM",
  Other: "OTHER",
} as const;
export type ReportReason = (typeof ReportReason)[keyof typeof ReportReason];

export const Interest = {
  Music: "MUSIC",
  Movies: "MOVIES",
  Gaming: "GAMING",
  Sports: "SPORTS",
  Travel: "TRAVEL",
  Food: "FOOD",
  Books: "BOOKS",
  Technology: "TECHNOLOGY",
  Art: "ART",
  Fashion: "FASHION",
  Trekking: "TREKKING",
  Fitness: "FITNESS",
} as const;
export type Interest = (typeof Interest)[keyof typeof Interest];

export const NepalCity = {
  Kathmandu: "KATHMANDU",
  Pokhara: "POKHARA",
  Lalitpur: "LALITPUR",
  Bhaktapur: "BHAKTAPUR",
  Biratnagar: "BIRATNAGAR",
  Birgunj: "BIRGUNJ",
  Dharan: "DHARAN",
  Butwal: "BUTWAL",
  Nepalgunj: "NEPALGUNJ",
  Hetauda: "HETAUDA",
  Dhangadhi: "DHANGADHI",
  Itahari: "ITAHARI",
  Janakpur: "JANAKPUR",
  Bharatpur: "BHARATPUR",
  Ghorahi: "GHORAHI",
  Tulsipur: "TULSIPUR",
  Bhairahawa: "BHAIRAHAWA",
  Surkhet: "SURKHET",
  Ilam: "ILAM",
  Damak: "DAMAK",
} as const;
export type NepalCity = (typeof NepalCity)[keyof typeof NepalCity];

export const ReportStatus = {
  Open: "OPEN",
  UnderReview: "UNDER_REVIEW",
  ActionTaken: "ACTION_TAKEN",
  Dismissed: "DISMISSED",
} as const;
export type ReportStatus = (typeof ReportStatus)[keyof typeof ReportStatus];

export const ModerationEventType = {
  TextFlagged: "TEXT_FLAGGED",
  FrameFlagged: "FRAME_FLAGGED",
  SamplingMissing: "SAMPLING_MISSING",
  ReportFiled: "REPORT_FILED",
} as const;
export type ModerationEventType = (typeof ModerationEventType)[keyof typeof ModerationEventType];

export const PaymentStatus = {
  Pending: "PENDING",
  Processing: "PROCESSING",
  Success: "SUCCESS",
  Failed: "FAILED",
  Expired: "EXPIRED",
} as const;
export type PaymentStatus = (typeof PaymentStatus)[keyof typeof PaymentStatus];

export const SubscriptionPlan = {
  Free: "FREE",
  PremiumMonthly: "PREMIUM_MONTHLY",
} as const;
export type SubscriptionPlan = (typeof SubscriptionPlan)[keyof typeof SubscriptionPlan];

export const SubscriptionStatus = {
  Active: "ACTIVE",
  Expired: "EXPIRED",
  Cancelled: "CANCELLED",
} as const;
export type SubscriptionStatus = (typeof SubscriptionStatus)[keyof typeof SubscriptionStatus];

export const SubscriptionEventType = {
  Activated: "ACTIVATED",
  Extended: "EXTENDED",
} as const;
export type SubscriptionEventType =
  (typeof SubscriptionEventType)[keyof typeof SubscriptionEventType];

export const RiskLevel = {
  Low: "LOW",
  Medium: "MEDIUM",
  High: "HIGH",
} as const;
export type RiskLevel = (typeof RiskLevel)[keyof typeof RiskLevel];

export const AdNetwork = {
  Test: "TEST",
  AdminGrant: "ADMIN_GRANT",
} as const;
export type AdNetwork = (typeof AdNetwork)[keyof typeof AdNetwork];

export const MessageKind = {
  Session: "SESSION",
  Direct: "DIRECT",
} as const;
export type MessageKind = (typeof MessageKind)[keyof typeof MessageKind];

export const CoinLedgerEntryType = {
  Purchase: "PURCHASE",
  GiftSent: "GIFT_SENT",
  GiftReceived: "GIFT_RECEIVED",
  AdminGrant: "ADMIN_GRANT",
  QuestReward: "QUEST_REWARD",
  ReferralReward: "REFERRAL_REWARD",
} as const;
export type CoinLedgerEntryType = (typeof CoinLedgerEntryType)[keyof typeof CoinLedgerEntryType];

export const FollowStatus = {
  Pending: "PENDING",
  Accepted: "ACCEPTED",
} as const;
export type FollowStatus = (typeof FollowStatus)[keyof typeof FollowStatus];

export const CoinGiftStatus = {
  Pending: "PENDING",
  Claimed: "CLAIMED",
} as const;
export type CoinGiftStatus = (typeof CoinGiftStatus)[keyof typeof CoinGiftStatus];

export const OAuthReturnApp = {
  Web: "web",
  Admin: "admin",
} as const;
export type OAuthReturnApp = (typeof OAuthReturnApp)[keyof typeof OAuthReturnApp];

export const QuestCategory = {
  SessionCount: "SESSION_COUNT",
  Duration: "DURATION",
  DistinctPartners: "DISTINCT_PARTNERS",
  TextMessage: "TEXT_MESSAGE",
  Social: "SOCIAL",
} as const;
export type QuestCategory = (typeof QuestCategory)[keyof typeof QuestCategory];

export const PromptCategory = {
  Culture: "CULTURE",
  Local: "LOCAL",
  Debate: "DEBATE",
  Icebreaker: "ICEBREAKER",
} as const;
export type PromptCategory = (typeof PromptCategory)[keyof typeof PromptCategory];

export const BadgeKind = {
  Milestone: "MILESTONE",
  Streak: "STREAK",
  Seasonal: "SEASONAL",
  Custom: "CUSTOM",
} as const;
export type BadgeKind = (typeof BadgeKind)[keyof typeof BadgeKind];

export const BadgeShape = {
  Circle: "CIRCLE",
  Hexagon: "HEXAGON",
  Shield: "SHIELD",
  Star: "STAR",
  RoundedSquare: "ROUNDED_SQUARE",
} as const;
export type BadgeShape = (typeof BadgeShape)[keyof typeof BadgeShape];

export const BADGE_ICON_NAMES = [
  "trophy",
  "flame",
  "star",
  "crown",
  "shield",
  "shield-check",
  "sparkle",
  "sparkles",
  "award",
  "zap",
  "target",
  "rocket",
  "gem",
  "heart",
  "thumbs-up",
  "badge-check",
  "sun",
  "moon",
  "mountain",
  "compass",
  "map-pin",
  "gift",
  "check-circle-2",
  "users",
  "user-check",
  "message-circle",
  "video",
  "phone",
  "globe",
  "calendar",
  "clock",
  "book-open",
  "palette",
  "music",
  "camera",
  "coffee",
  "umbrella",
  "snowflake",
  "leaf",
  "feather",
] as const;
export type BadgeIconName = (typeof BADGE_ICON_NAMES)[number];
