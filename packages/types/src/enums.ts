export const ParticipantKind = {
  Guest: "GUEST",
  User: "USER",
} as const;
export type ParticipantKind = (typeof ParticipantKind)[keyof typeof ParticipantKind];

export const UserRole = {
  Member: "MEMBER",
  Admin: "ADMIN",
} as const;
export type UserRole = (typeof UserRole)[keyof typeof UserRole];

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
} as const;
export type AdNetwork = (typeof AdNetwork)[keyof typeof AdNetwork];

export const MessageKind = {
  Session: "SESSION",
  Direct: "DIRECT",
} as const;
export type MessageKind = (typeof MessageKind)[keyof typeof MessageKind];
