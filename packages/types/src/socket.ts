import type { ChatMode, Interest, NepalCity, SessionEndReason, ReportReason } from "./enums.js";

export const ClientSocketEvent = {
  JoinQueue: "queue:join",
  LeaveQueue: "queue:leave",
  Skip: "chat:skip",
  Report: "chat:report",
  WebrtcOffer: "webrtc:offer",
  WebrtcAnswer: "webrtc:answer",
  WebrtcIceCandidate: "webrtc:ice-candidate",
  WebrtcFailed: "webrtc:failed",
  WebrtcConnected: "webrtc:connected",
  Heartbeat: "usage:heartbeat",
  PresenceHeartbeat: "presence:heartbeat",
  SendMessage: "chat:message:send",
  FrameSample: "moderation:frame-sample",
} as const;
export type ClientSocketEvent = (typeof ClientSocketEvent)[keyof typeof ClientSocketEvent];

export const ServerSocketEvent = {
  QueueStatus: "queue:status",
  Matched: "chat:matched",
  SessionEnded: "chat:ended",
  IceServers: "webrtc:ice-servers",
  WebrtcOffer: "webrtc:offer",
  WebrtcAnswer: "webrtc:answer",
  WebrtcIceCandidate: "webrtc:ice-candidate",
  ErrorEvent: "error",
  UsageUpdate: "usage:update",
  TimeExpired: "usage:time-expired",
  MessageReceived: "chat:message:received",
  QuestProgressUpdated: "quests:progress-updated",
  QuestCompleted: "quests:completed",
  LevelUp: "quests:level-up",
  BadgeAwarded: "quests:badge-awarded",
} as const;
export type ServerSocketEvent = (typeof ServerSocketEvent)[keyof typeof ServerSocketEvent];

export const SocketErrorCode = {
  Unauthenticated: "UNAUTHENTICATED",
  AlreadyQueued: "ALREADY_QUEUED",
  NotQueued: "NOT_QUEUED",
  NoActiveSession: "NO_ACTIVE_SESSION",
  NotYourPeer: "NOT_YOUR_PEER",
  RateLimited: "RATE_LIMITED",
  ValidationFailed: "VALIDATION_FAILED",
  RealtimeUnavailable: "REALTIME_UNAVAILABLE",
} as const;
export type SocketErrorCode = (typeof SocketErrorCode)[keyof typeof SocketErrorCode];

export interface JoinQueuePayload {
  mode: ChatMode;
  interests?: Interest[];
  city?: NepalCity;
}

export interface SkipPayload {
  sessionId: string;
}

export interface ReportPayload {
  sessionId: string;
  reason: ReportReason;
  details?: string;
}

export interface WebrtcOfferPayload {
  sessionId: string;
  sdp: string;
}

export interface WebrtcAnswerPayload {
  sessionId: string;
  sdp: string;
}

export interface WebrtcIceCandidatePayload {
  sessionId: string;
  candidate: string;
  sdpMid: string | null;
  sdpMLineIndex: number | null;
}

export interface WebrtcFailedPayload {
  sessionId: string;
}

export interface WebrtcConnectedPayload {
  sessionId: string;
}

export interface QueueStatusPayload {
  queued: boolean;
  position: number | null;
}

export interface MatchedChallengePrompt {
  id: string;
  textKey: string;
}

export interface MatchedPayload {
  sessionId: string;
  mode: ChatMode;
  isInitiator: boolean;
  shouldSampleRemote: boolean;
  partnerIsRegistered: boolean;
  prompt: MatchedChallengePrompt | null;
}

export interface FrameSamplePayload {
  sessionId: string;
  imageBase64: string;
}

export interface SessionEndedPayload {
  sessionId: string;
  reason: SessionEndReason;
}

export interface IceServerConfig {
  urls: string | string[];
  username?: string;
  credential?: string;
}

export interface IceServersPayload {
  iceServers: IceServerConfig[];
  relayOnly: boolean;
}

export interface SocketErrorPayload {
  code: SocketErrorCode;
  message: string;
}

export interface HeartbeatPayload {
  sessionId: string;
}

export interface UsageUpdatePayload {
  secondsUsedToday: number;
  effectiveDailySeconds: number;
  remainingSeconds: number | null;
  isSubscribed: boolean;
}

export interface TimeExpiredPayload {
  sessionId: string;
}

export interface SendMessagePayload {
  sessionId: string;
  body: string;
}

export interface MessageReceivedPayload {
  sessionId: string;
  body: string;
  sentAt: string;
}

export interface QuestProgressUpdatedPayload {
  questAssignmentId: string;
  progressCount: number;
  targetCount: number;
}

export interface QuestCompletedPayload {
  questAssignmentId: string;
  xpReward: number;
  coinReward: number;
}

export interface LevelUpPayload {
  level: number;
  totalXp: number;
}

export interface BadgeAwardedPayload {
  badgeDefinitionId: string;
}
