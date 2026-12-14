"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Socket } from "socket.io-client";
import {
  ClientSocketEvent,
  ServerSocketEvent,
  SessionEndReason,
  type ChatMode,
  type Interest,
  type JoinQueuePayload,
  type MatchedChallengePrompt,
  type MatchedPayload,
  type NepalCity,
  type QueueStatusPayload,
  type ReportPayload,
  type ReportReason,
  type SessionEndedPayload,
  type SocketErrorPayload,
} from "@bhetly/types";

export interface MatchPreferences {
  interests?: Interest[];
  city?: NepalCity;
}

export const MatchmakingStatus = {
  Idle: "idle",
  Searching: "searching",
  Matched: "matched",
  Ended: "ended",
} as const;
export type MatchmakingStatus = (typeof MatchmakingStatus)[keyof typeof MatchmakingStatus];

export interface MatchmakingState {
  status: MatchmakingStatus;
  sessionId: string | null;
  mode: ChatMode | null;
  isInitiator: boolean;
  shouldSampleRemote: boolean;
  partnerIsRegistered: boolean;
  prompt: MatchedChallengePrompt | null;
  endReason: SessionEndReason | null;
  queuePosition: number | null;
  lastError: SocketErrorPayload | null;
}

export interface UseMatchmakingResult extends MatchmakingState {
  join: (mode: ChatMode, preferences?: MatchPreferences) => void;
  leaveQueue: () => void;
  skip: () => void;
  report: (reason: ReportReason, details?: string) => void;
}

const initialState: MatchmakingState = {
  status: MatchmakingStatus.Idle,
  sessionId: null,
  mode: null,
  isInitiator: false,
  shouldSampleRemote: false,
  partnerIsRegistered: false,
  prompt: null,
  endReason: null,
  queuePosition: null,
  lastError: null,
};

export function useMatchmaking(socket: Socket | null): UseMatchmakingResult {
  const [state, setState] = useState<MatchmakingState>(initialState);
  const stateRef = useRef(state);
  stateRef.current = state;
  const lastModeRef = useRef<ChatMode | null>(null);
  const lastPreferencesRef = useRef<MatchPreferences>({});

  useEffect(() => {
    if (!socket) return;
    const activeSocket = socket;
    let hasConnectedOnce = activeSocket.connected;

    function handleConnect(): void {
      if (!hasConnectedOnce) {
        hasConnectedOnce = true;
        return;
      }

      const current = stateRef.current;
      if (current.status === MatchmakingStatus.Matched) {
        setState({
          ...initialState,
          status: MatchmakingStatus.Ended,
          endReason: SessionEndReason.PeerDisconnected,
        });
        return;
      }
      if (current.status === MatchmakingStatus.Searching && lastModeRef.current) {
        const payload: JoinQueuePayload = {
          mode: lastModeRef.current,
          ...lastPreferencesRef.current,
        };
        activeSocket.emit(ClientSocketEvent.JoinQueue, payload);
      }
    }

    function handleMatched(payload: MatchedPayload): void {
      setState({
        status: MatchmakingStatus.Matched,
        sessionId: payload.sessionId,
        mode: payload.mode,
        isInitiator: payload.isInitiator,
        shouldSampleRemote: payload.shouldSampleRemote,
        partnerIsRegistered: payload.partnerIsRegistered,
        prompt: payload.prompt,
        endReason: null,
        queuePosition: null,
        lastError: null,
      });
    }

    function handleEnded(payload: SessionEndedPayload): void {
      setState((current) => {
        if (current.sessionId !== payload.sessionId) return current;
        return { ...initialState, status: MatchmakingStatus.Ended, endReason: payload.reason };
      });
    }

    function handleQueueStatus(payload: QueueStatusPayload): void {
      setState((current) => {
        if (current.status === MatchmakingStatus.Matched) return current;
        return payload.queued
          ? {
              ...initialState,
              status: MatchmakingStatus.Searching,
              queuePosition: payload.position,
            }
          : { ...initialState, status: MatchmakingStatus.Idle };
      });
    }

    function handleError(payload: SocketErrorPayload): void {
      setState((current) => ({ ...current, lastError: payload }));
    }

    activeSocket.on("connect", handleConnect);
    activeSocket.on(ServerSocketEvent.Matched, handleMatched);
    activeSocket.on(ServerSocketEvent.SessionEnded, handleEnded);
    activeSocket.on(ServerSocketEvent.QueueStatus, handleQueueStatus);
    activeSocket.on(ServerSocketEvent.ErrorEvent, handleError);

    return () => {
      activeSocket.off("connect", handleConnect);
      activeSocket.off(ServerSocketEvent.Matched, handleMatched);
      activeSocket.off(ServerSocketEvent.SessionEnded, handleEnded);
      activeSocket.off(ServerSocketEvent.QueueStatus, handleQueueStatus);
      activeSocket.off(ServerSocketEvent.ErrorEvent, handleError);
    };
  }, [socket]);

  const join = useCallback(
    (mode: ChatMode, preferences: MatchPreferences = {}) => {
      if (!socket) return;
      lastModeRef.current = mode;
      lastPreferencesRef.current = preferences;
      setState({ ...initialState, status: MatchmakingStatus.Searching });
      const payload: JoinQueuePayload = { mode, ...preferences };
      socket.emit(ClientSocketEvent.JoinQueue, payload);
    },
    [socket],
  );

  const leaveQueue = useCallback(() => {
    if (!socket) return;
    lastModeRef.current = null;
    socket.emit(ClientSocketEvent.LeaveQueue);
    setState(initialState);
  }, [socket]);

  const skip = useCallback(() => {
    const sessionId = stateRef.current.sessionId;
    if (!socket || !sessionId) return;
    socket.emit(ClientSocketEvent.Skip, { sessionId });
  }, [socket]);

  const report = useCallback(
    (reason: ReportReason, details?: string) => {
      const sessionId = stateRef.current.sessionId;
      if (!socket || !sessionId) return;
      const payload: ReportPayload = {
        sessionId,
        reason,
        ...(details !== undefined ? { details } : {}),
      };
      socket.emit(ClientSocketEvent.Report, payload);
    },
    [socket],
  );

  return { ...state, join, leaveQueue, skip, report };
}
