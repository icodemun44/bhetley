"use client";

import { useEffect, useId, useRef } from "react";

const TURNSTILE_SCRIPT_SRC = "https://challenges.cloudflare.com/turnstile/v0/api.js";
const DEV_BYPASS_TOKEN = "dev-bypass-token";

interface TurnstileGlobal {
  render: (
    container: HTMLElement,
    options: { sitekey: string; callback: (token: string) => void },
  ) => void;
}

declare global {
  interface Window {
    turnstile?: TurnstileGlobal;
  }
}

export interface TurnstileWidgetProps {
  onToken: (token: string) => void;
}

function loadTurnstileScript(): Promise<void> {
  if (window.turnstile) return Promise.resolve();

  const existing = document.querySelector<HTMLScriptElement>(
    `script[src="${TURNSTILE_SCRIPT_SRC}"]`,
  );
  if (existing) {
    return new Promise((resolvePromise) =>
      existing.addEventListener("load", () => resolvePromise()),
    );
  }

  return new Promise((resolvePromise) => {
    const script = document.createElement("script");
    script.src = TURNSTILE_SCRIPT_SRC;
    script.async = true;
    script.addEventListener("load", () => resolvePromise());
    document.head.appendChild(script);
  });
}

export function TurnstileWidget({ onToken }: TurnstileWidgetProps) {
  const containerId = useId();
  const containerRef = useRef<HTMLDivElement>(null);
  const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;

  useEffect(() => {
    if (!siteKey) {
      onToken(DEV_BYPASS_TOKEN);
      return;
    }

    let cancelled = false;

    void loadTurnstileScript().then(() => {
      if (cancelled || !containerRef.current || !window.turnstile) return;
      window.turnstile.render(containerRef.current, { sitekey: siteKey, callback: onToken });
    });

    return () => {
      cancelled = true;
    };
  }, [siteKey, onToken]);

  if (!siteKey) return null;

  return <div id={containerId} ref={containerRef} />;
}
