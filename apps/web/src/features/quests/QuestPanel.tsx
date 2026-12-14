"use client";

import { useTranslations } from "next-intl";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AchievementBadge, Button, cn } from "@bhetly/design-system";
import { CheckCircle2, Flame, Snowflake } from "lucide-react";
import { apiClient } from "@/lib/api-client";

const TODAY_QUESTS_QUERY_KEY = ["quests", "today"];

export interface QuestPanelProps {
  showHeading?: boolean;
}

export function QuestPanel({ showHeading = true }: QuestPanelProps = {}) {
  const t = useTranslations("quests");
  const tRoot = useTranslations();
  const queryClient = useQueryClient();

  const todayQuery = useQuery({
    queryKey: TODAY_QUESTS_QUERY_KEY,
    queryFn: () => apiClient.quests.getToday(),
  });

  const equipMutation = useMutation({
    mutationFn: (badgeAwardId: string | null) => apiClient.quests.equipBadge(badgeAwardId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: TODAY_QUESTS_QUERY_KEY }),
  });

  if (todayQuery.isPending) return null;
  if (todayQuery.isError) return null;

  const today = todayQuery.data;

  return (
    <div className={cn("flex flex-col gap-6", showHeading && "border-t border-border pt-6")}>
      {showHeading && (
        <div>
          <h2 className="text-xl font-bold text-foreground">{t("title")}</h2>
        </div>
      )}

      <div className="flex items-center gap-4">
        <span className="flex size-14 shrink-0 items-center justify-center rounded-full bg-primary text-lg font-bold text-primary-foreground">
          {today.level}
        </span>
        <div className="flex flex-1 flex-col gap-1">
          <div className="flex items-center justify-between text-sm">
            <span className="font-medium text-foreground">
              {t("levelLabel", { level: today.level })}
            </span>
            <span className="text-muted-foreground">{t("xpLabel", { xp: today.totalXp })}</span>
          </div>
          {today.currentStreakDays > 0 && (
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Flame size={13} strokeWidth={2} className="text-warning" aria-hidden="true" />
              {t("streakLabel", { days: today.currentStreakDays })}
              {today.streakFreezesAvailable > 0 && (
                <span className="ml-1 inline-flex items-center gap-1">
                  <Snowflake size={13} strokeWidth={2} aria-hidden="true" />
                  {t("streakFreezeAvailable", { count: today.streakFreezesAvailable })}
                </span>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <h3 className="text-sm font-semibold text-foreground">{t("todaysQuests")}</h3>
        {today.quests.length === 0 && (
          <p className="text-sm text-muted-foreground">{t("noActiveQuests")}</p>
        )}
        {today.quests.map((quest) => {
          const isComplete = quest.completedAt !== null;
          const fraction =
            quest.targetCount > 0
              ? Math.min(1, quest.progressCount / quest.targetCount)
              : isComplete
                ? 1
                : 0;
          return (
            <div
              key={quest.id}
              className="flex flex-col gap-1.5 rounded-xl border border-border p-3"
            >
              <div className="flex items-center justify-between gap-3">
                <span className="text-sm text-foreground">
                  {quest.titleKey ? tRoot(quest.titleKey) : quest.templateId}
                </span>
                <span className="shrink-0 text-xs font-medium text-muted-foreground">
                  {isComplete ? (
                    <span className="inline-flex items-center gap-1 text-success">
                      <CheckCircle2 size={13} strokeWidth={2.2} aria-hidden="true" />
                      {t("questCompleted")}
                    </span>
                  ) : (
                    `${quest.progressCount}/${quest.targetCount}`
                  )}
                </span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-muted">
                <div
                  className={cn("h-full rounded-full", isComplete ? "bg-success" : "bg-primary")}
                  style={{ width: `${fraction * 100}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>

      <div className="flex flex-col gap-2">
        <h3 className="text-sm font-semibold text-foreground">{t("badgesTitle")}</h3>
        {today.badges.length === 0 && (
          <p className="text-sm text-muted-foreground">{t("noBadges")}</p>
        )}
        {today.badges.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {today.badges.map((badge) => {
              const isEquipped = badge.equippedAt !== null;
              const label = tRoot(badge.titleKey);
              const isDesigned = Boolean(badge.shape) || Boolean(badge.imageUrl);
              return (
                <Button
                  key={badge.id}
                  type="button"
                  variant={isEquipped ? "primary" : "secondary"}
                  size="sm"
                  isLoading={equipMutation.isPending && equipMutation.variables === badge.id}
                  onClick={() => equipMutation.mutate(isEquipped ? null : badge.id)}
                >
                  <span className="flex items-center gap-1.5">
                    <AchievementBadge
                      shape={badge.shape}
                      backgroundColor={badge.backgroundColor}
                      borderColor={badge.borderColor}
                      iconName={badge.iconName}
                      imageUrl={badge.imageUrl}
                      label={label}
                      size="sm"
                    />
                    {isDesigned && label}
                  </span>
                </Button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
