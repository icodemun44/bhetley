"use client";

import { useEffect, useState } from "react";
import { io, type Socket } from "socket.io-client";
import { ClientSocketEvent, ServerSocketEvent, type IceServersPayload } from "@nepchat/types";

const PRESENCE_HEARTBEAT_INTERVAL_MS = 12_000;

export const SocketConnectionState = {
  Connecting: "connecting",
  Connected: "connected",
  Disconnected: "disconnected",
  Error: "error",
} as const;
export type SocketConnectionState =
  (typeof SocketConnectionState)[keyof typeof SocketConnectionState];

export interface UseSocketResult {
  socket: Socket | null;
  connectionState: SocketConnectionState;
  connectionError: string | null;
  iceServers: IceServersPayload | null;
}

export function useSocket(url: string): UseSocketResult {
  const [socket, setSocket] = useState<Socket | null>(null);
  const [connectionState, setConnectionState] = useState<SocketConnectionState>(
    SocketConnectionState.Connecting,
  );
  const [connectionError, setConnectionError] = useState<string | null>(null);
  const [iceServers, setIceServers] = useState<IceServersPayload | null>(null);

  useEffect(() => {
    const instance = io(url, {
      withCredentials: true,
      transports: ["websocket", "polling"],
    });

    setSocket(instance);
    setConnectionState(SocketConnectionState.Connecting);
    setConnectionError(null);
    setIceServers(null);

    const sendPresenceHeartbeat = (): void => {
      if (instance.connected) instance.emit(ClientSocketEvent.PresenceHeartbeat);
    };
    const presenceTimer = setInterval(sendPresenceHeartbeat, PRESENCE_HEARTBEAT_INTERVAL_MS);

    instance.on("connect", () => {
      setConnectionState(SocketConnectionState.Connected);
      setConnectionError(null);
      sendPresenceHeartbeat();
    });
    instance.on("disconnect", () => setConnectionState(SocketConnectionState.Disconnected));
    instance.on("connect_error", (error: Error) => {
      setConnectionState(SocketConnectionState.Error);
      setConnectionError(error.message);
    });
    instance.on(ServerSocketEvent.IceServers, (payload: IceServersPayload) => {
      setIceServers(payload);
    });

    return () => {
      clearInterval(presenceTimer);
      instance.close();
      setSocket(null);
    };
  }, [url]);

  return { socket, connectionState, connectionError, iceServers };
}
