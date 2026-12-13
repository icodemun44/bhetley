"use client";

import { useEffect, useRef } from "react";
import { cn } from "./lib/cn.js";

export interface MessageThreadItem {
  id: string;
  body: string;
  isSelf: boolean;
}

export interface MessageThreadProps {
  messages: MessageThreadItem[];
  emptyLabel?: string;
  className?: string;
}

export function MessageThread({ messages, emptyLabel, className }: MessageThreadProps) {
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: "end" });
  }, [messages.length]);

  if (messages.length === 0 && emptyLabel !== undefined) {
    return (
      <div
        className={cn(
          "flex flex-1 items-center justify-center p-4 text-sm text-muted-foreground",
          className,
        )}
      >
        {emptyLabel}
      </div>
    );
  }

  return (
    <div
      role="log"
      aria-live="polite"
      className={cn("flex flex-1 flex-col gap-2 overflow-y-auto p-4", className)}
    >
      {messages.map((message) => (
        <div
          key={message.id}
          className={cn(
            "max-w-[75%] rounded-2xl px-3 py-2 text-sm break-words",
            message.isSelf
              ? "self-end bg-primary text-primary-foreground"
              : "self-start bg-muted text-foreground",
          )}
        >
          {message.body}
        </div>
      ))}
      <div ref={bottomRef} />
    </div>
  );
}
