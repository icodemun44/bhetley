"use client";

import { useTranslations } from "next-intl";
import { Sparkles } from "lucide-react";

export interface GuestXpNudgeProps {
  completedSessionCount: number;
}

export function GuestXpNudge({ completedSessionCount }: GuestXpNudgeProps) {
  const t = useTranslations("quests");

  if (completedSessionCount <= 0) return null;

  return (
    <div className="flex items-start gap-2.5 rounded-2xl border border-border bg-card p-3">
      <Sparkles size={18} strokeWidth={1.75} className="mt-0.5 shrink-0 text-primary" />
      <div className="flex flex-col gap-0.5">
        <p className="text-sm font-medium text-foreground">
          {t("guestNudgeTitle", { count: completedSessionCount })}
        </p>
        <p className="text-xs text-muted-foreground">{t("guestNudgeBody")}</p>
      </div>
    </div>
  );
}
