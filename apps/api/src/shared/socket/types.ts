import type { Server, Socket } from "socket.io";
import {
  type ClientSocketEvent,
  type ServerSocketEvent,
  type BadgeAwardedPayload,
  type FrameSamplePayload,
  type HeartbeatPayload,
  type IceServersPayload,
  type JoinQueuePayload,
  type LevelUpPayload,
  type MatchedPayload,
  type MessageReceivedPayload,
  type QueueStatusPayload,
  type QuestCompletedPayload,
  type QuestProgressUpdatedPayload,
  type ReportPayload,
  type SendMessagePayload,
  type SessionEndedPayload,
  type SkipPayload,
  type SocketErrorPayload,
  type TimeExpiredPayload,
  type UsageUpdatePayload,
  type WebrtcAnswerPayload,
  type WebrtcConnectedPayload,
  type WebrtcFailedPayload,
  type WebrtcIceCandidatePayload,
  type WebrtcOfferPayload,
} from "@bhetly/types";
import type { RequestActor } from "../middleware/require-auth.js";

export interface ClientToServerEvents {
  [ClientSocketEvent.JoinQueue]: (payload: JoinQueuePayload) => void;
  [ClientSocketEvent.LeaveQueue]: () => void;
  [ClientSocketEvent.Skip]: (payload: SkipPayload) => void;
  [ClientSocketEvent.Report]: (payload: ReportPayload) => void;
  [ClientSocketEvent.WebrtcOffer]: (payload: WebrtcOfferPayload) => void;
  [ClientSocketEvent.WebrtcAnswer]: (payload: WebrtcAnswerPayload) => void;
  [ClientSocketEvent.WebrtcIceCandidate]: (payload: WebrtcIceCandidatePayload) => void;
  [ClientSocketEvent.WebrtcFailed]: (payload: WebrtcFailedPayload) => void;
  [ClientSocketEvent.WebrtcConnected]: (payload: WebrtcConnectedPayload) => void;
  [ClientSocketEvent.Heartbeat]: (payload: HeartbeatPayload) => void;
  [ClientSocketEvent.PresenceHeartbeat]: () => void;
  [ClientSocketEvent.SendMessage]: (payload: SendMessagePayload) => void;
  [ClientSocketEvent.FrameSample]: (payload: FrameSamplePayload) => void;
}

export interface ServerToClientEvents {
  [ServerSocketEvent.QueueStatus]: (payload: QueueStatusPayload) => void;
  [ServerSocketEvent.Matched]: (payload: MatchedPayload) => void;
  [ServerSocketEvent.SessionEnded]: (payload: SessionEndedPayload) => void;
  [ServerSocketEvent.IceServers]: (payload: IceServersPayload) => void;
  [ServerSocketEvent.WebrtcOffer]: (payload: WebrtcOfferPayload) => void;
  [ServerSocketEvent.WebrtcAnswer]: (payload: WebrtcAnswerPayload) => void;
  [ServerSocketEvent.WebrtcIceCandidate]: (payload: WebrtcIceCandidatePayload) => void;
  [ServerSocketEvent.ErrorEvent]: (payload: SocketErrorPayload) => void;
  [ServerSocketEvent.UsageUpdate]: (payload: UsageUpdatePayload) => void;
  [ServerSocketEvent.TimeExpired]: (payload: TimeExpiredPayload) => void;
  [ServerSocketEvent.MessageReceived]: (payload: MessageReceivedPayload) => void;
  [ServerSocketEvent.QuestProgressUpdated]: (payload: QuestProgressUpdatedPayload) => void;
  [ServerSocketEvent.QuestCompleted]: (payload: QuestCompletedPayload) => void;
  [ServerSocketEvent.LevelUp]: (payload: LevelUpPayload) => void;
  [ServerSocketEvent.BadgeAwarded]: (payload: BadgeAwardedPayload) => void;
}

export type InterServerEvents = Record<string, never>;

export interface SocketData {
  actor: RequestActor;
  queued?: boolean;
}

export type AppSocketServer = Server<
  ClientToServerEvents,
  ServerToClientEvents,
  InterServerEvents,
  SocketData
>;

export type AppSocket = Socket<
  ClientToServerEvents,
  ServerToClientEvents,
  InterServerEvents,
  SocketData
>;
