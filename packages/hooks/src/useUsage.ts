"use client";

import { useEffect, useState } from "react";
import type { Socket } from "socket.io-client";
import {
  ClientSocketEvent,
  ServerSocketEvent,
  type TimeExpiredPayload,
  type UsageUpdatePayload,
} from "@nepchat/types";

const HEARTBEAT_INTERVAL_MS = 20_000;

export interface UsageState {
  secondsUsedToday: number;
  effectiveDailySeconds: number;
  remainingSeconds: number | null;
  isSubscribed: boolean;
  timeExpired: boolean;
}

export interface UseUsageParams {
  socket: Socket | null;
  sessionId: string | null;
}

export type UseUsageResult = UsageState;

const initialState: UsageState = {
  secondsUsedToday: 0,
  effectiveDailySeconds: 0,
  remainingSeconds: null,
  isSubscribed: false,
  timeExpired: false,
};

export function useUsage({ socket, sessionId }: UseUsageParams): UseUsageResult {
  const [state, setState] = useState<UsageState>(initialState);

  useEffect(() => {
    setState(initialState);
    if (!socket || !sessionId) return;
    const activeSocket = socket;

    function handleUsageUpdate(payload: UsageUpdatePayload): void {
      setState((current) => ({
        ...current,
        secondsUsedToday: payload.secondsUsedToday,
        effectiveDailySeconds: payload.effectiveDailySeconds,
        remainingSeconds: payload.remainingSeconds,
        isSubscribed: payload.isSubscribed,
      }));
    }

    function handleTimeExpired(payload: TimeExpiredPayload): void {
      if (payload.sessionId !== sessionId) return;
      setState((current) => ({ ...current, timeExpired: true }));
    }

    activeSocket.on(ServerSocketEvent.UsageUpdate, handleUsageUpdate);
    activeSocket.on(ServerSocketEvent.TimeExpired, handleTimeExpired);

    function emitHeartbeat(): void {
      activeSocket.emit(ClientSocketEvent.Heartbeat, { sessionId });
    }

    emitHeartbeat();
    const interval = setInterval(emitHeartbeat, HEARTBEAT_INTERVAL_MS);

    return () => {
      clearInterval(interval);
      activeSocket.off(ServerSocketEvent.UsageUpdate, handleUsageUpdate);
      activeSocket.off(ServerSocketEvent.TimeExpired, handleTimeExpired);
    };
  }, [socket, sessionId]);

  return state;
}
