"use client";

import { useId, useState, type FormEvent } from "react";
import { Button } from "./Button.js";
import { cn } from "./lib/cn.js";

export interface MessageComposerProps {
  onSend: (body: string) => void;
  placeholder?: string;
  sendLabel?: string;
  disabled?: boolean;
  isSending?: boolean;
  className?: string;
}

export function MessageComposer({
  onSend,
  placeholder,
  sendLabel = "Send",
  disabled = false,
  isSending = false,
  className,
}: MessageComposerProps) {
  const [value, setValue] = useState("");
  const inputId = useId();

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    const trimmed = value.trim();
    if (!trimmed) return;
    onSend(trimmed);
    setValue("");
  }

  return (
    <form
      onSubmit={handleSubmit}
      className={cn("flex items-center gap-2 border-t border-border p-3", className)}
    >
      <label className="sr-only" htmlFor={inputId}>
        {placeholder ?? sendLabel}
      </label>
      <input
        id={inputId}
        name="message"
        value={value}
        onChange={(event) => setValue(event.target.value)}
        placeholder={placeholder}
        disabled={disabled}
        autoComplete="off"
        className="h-11 flex-1 rounded-lg border border-input bg-card px-3 text-base text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
      />
      <Button type="submit" isLoading={isSending} disabled={disabled || value.trim().length === 0}>
        {sendLabel}
      </Button>
    </form>
  );
}
