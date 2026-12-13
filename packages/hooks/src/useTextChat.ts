"use client";

import { useCallback, useEffect, useState } from "react";
import type { Socket } from "socket.io-client";
import { ClientSocketEvent, ServerSocketEvent, type MessageReceivedPayload } from "@nepchat/types";

export interface TextChatMessage {
  id: string;
  body: string;
  isSelf: boolean;
  sentAt: string;
}

export interface UseTextChatParams {
  socket: Socket | null;
  sessionId: string | null;
}

export interface UseTextChatResult {
  messages: TextChatMessage[];
  sendMessage: (body: string) => void;
}

export function useTextChat({ socket, sessionId }: UseTextChatParams): UseTextChatResult {
  const [messages, setMessages] = useState<TextChatMessage[]>([]);

  useEffect(() => {
    setMessages([]);
    if (!socket || !sessionId) return;
    const activeSocket = socket;

    function handleMessageReceived(payload: MessageReceivedPayload): void {
      if (payload.sessionId !== sessionId) return;
      setMessages((current) => [
        ...current,
        { id: crypto.randomUUID(), body: payload.body, isSelf: false, sentAt: payload.sentAt },
      ]);
    }

    activeSocket.on(ServerSocketEvent.MessageReceived, handleMessageReceived);
    return () => {
      activeSocket.off(ServerSocketEvent.MessageReceived, handleMessageReceived);
    };
  }, [socket, sessionId]);

  const sendMessage = useCallback(
    (body: string) => {
      if (!socket || !sessionId) return;
      const trimmed = body.trim();
      if (!trimmed) return;

      socket.emit(ClientSocketEvent.SendMessage, { sessionId, body: trimmed });
      setMessages((current) => [
        ...current,
        { id: crypto.randomUUID(), body: trimmed, isSelf: true, sentAt: new Date().toISOString() },
      ]);
    },
    [socket, sessionId],
  );

  return { messages, sendMessage };
}
