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
  iceServers: IceServersPayload | null;
}

export function useSocket(url: string): UseSocketResult {
  const [socket, setSocket] = useState<Socket | null>(null);
  const [connectionState, setConnectionState] = useState<SocketConnectionState>(
    SocketConnectionState.Connecting,
  );
  const [iceServers, setIceServers] = useState<IceServersPayload | null>(null);

  useEffect(() => {
    const instance = io(url, {
      withCredentials: true,
      transports: ["websocket", "polling"],
    });

    setSocket(instance);
    setConnectionState(SocketConnectionState.Connecting);
    setIceServers(null);

    instance.on("connect", () => setConnectionState(SocketConnectionState.Connected));
    instance.on("disconnect", () => setConnectionState(SocketConnectionState.Disconnected));
    instance.on("connect_error", () => setConnectionState(SocketConnectionState.Error));
    instance.on(ServerSocketEvent.IceServers, (payload: IceServersPayload) => {
      setIceServers(payload);
    });

    return () => {
      instance.close();
      setSocket(null);
    };
  }, [url]);

  return { socket, connectionState, iceServers };
}
