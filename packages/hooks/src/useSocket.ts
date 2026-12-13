"use client";

import { useEffect, useState } from "react";
import { io, type Socket } from "socket.io-client";
import { ServerSocketEvent, type IceServersPayload } from "@nepchat/types";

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

    instance.on("connect", () => {
      setConnectionState(SocketConnectionState.Connected);
      setConnectionError(null);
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
      instance.close();
      setSocket(null);
    };
  }, [url]);

  return { socket, connectionState, connectionError, iceServers };
}
