"use client";

import { useTranslations } from "next-intl";
import type { MatchedChallengePrompt } from "@bhetly/types";
import { Sparkles } from "lucide-react";

export interface ChallengeCardProps {
  prompt: MatchedChallengePrompt | null;
}

export function ChallengeCard({ prompt }: ChallengeCardProps) {
  const t = useTranslations();

  if (!prompt) return null;

  return (
    <div className="flex items-start gap-2.5 rounded-2xl border border-video-chrome-border bg-video-chrome-bg-strong px-4 py-3 text-video-chrome-text">
      <Sparkles size={16} strokeWidth={1.9} className="mt-0.5 shrink-0" aria-hidden="true" />
      <div className="flex flex-col gap-0.5">
        <span className="text-[10px] font-medium tracking-[0.14em] text-video-chrome-text/70 uppercase">
          {t("quests.challengeCardTitle")}
        </span>
        <p className="text-sm font-medium">{t(prompt.textKey)}</p>
      </div>
    </div>
  );
}
