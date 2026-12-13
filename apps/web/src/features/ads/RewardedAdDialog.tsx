"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import type { WatchAdResult } from "@nepchat/client";
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  LiveRegion,
  Spinner,
} from "@nepchat/design-system";
import { apiClient } from "@/lib/api-client";

const AD_PLAYBACK_SECONDS = 5;

const AdStage = {
  Playing: "playing",
  Granting: "granting",
  Granted: "granted",
  NoFill: "no_fill",
  Error: "error",
} as const;
type AdStage = (typeof AdStage)[keyof typeof AdStage];

export interface RewardedAdDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onGranted: (result: WatchAdResult) => void;
}

export function RewardedAdDialog({ open, onOpenChange, onGranted }: RewardedAdDialogProps) {
  const t = useTranslations("ads");
  const [stage, setStage] = useState<AdStage>(AdStage.Playing);
  const [secondsLeft, setSecondsLeft] = useState(AD_PLAYBACK_SECONDS);
  const [grantedResult, setGrantedResult] = useState<WatchAdResult | null>(null);

  useEffect(() => {
    if (!open) return;
    setStage(AdStage.Playing);
    setSecondsLeft(AD_PLAYBACK_SECONDS);
    setGrantedResult(null);
  }, [open]);

  useEffect(() => {
    if (!open || stage !== AdStage.Playing) return;
    if (secondsLeft <= 0) {
      setStage(AdStage.Granting);
      return;
    }
    const timer = setTimeout(() => setSecondsLeft((current) => current - 1), 1000);
    return () => clearTimeout(timer);
  }, [open, stage, secondsLeft]);

  useEffect(() => {
    if (stage !== AdStage.Granting) return;
    let cancelled = false;

    apiClient.usage
      .watchAd()
      .then((result) => {
        if (cancelled) return;
        if (result.granted) {
          setGrantedResult(result);
          setStage(AdStage.Granted);
        } else {
          setStage(AdStage.NoFill);
        }
      })
      .catch(() => {
        if (!cancelled) setStage(AdStage.Error);
      });

    return () => {
      cancelled = true;
    };
  }, [stage]);

  function handleOpenChange(next: boolean): void {
    onOpenChange(next);
    if (!next && grantedResult) onGranted(grantedResult);
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("dialogTitle")}</DialogTitle>
          {stage === AdStage.Playing && (
            <DialogDescription>{t("playingDescription")}</DialogDescription>
          )}
        </DialogHeader>

        <LiveRegion message={t(`stageAnnouncements.${stage}`)} />

        {stage === AdStage.Playing && (
          <div className="flex flex-col items-center gap-3 py-6">
            <Spinner size={28} />
            <p className="text-2xl font-bold text-foreground">{secondsLeft}</p>
            <p className="text-sm text-muted-foreground">{t("adPlaceholderNote")}</p>
          </div>
        )}

        {stage === AdStage.Granting && (
          <div className="flex flex-col items-center gap-3 py-6">
            <Spinner size={28} />
            <p className="text-sm text-muted-foreground">{t("grantingBody")}</p>
          </div>
        )}

        {stage === AdStage.Granted && grantedResult && (
          <p className="py-4 text-center text-success">
            {t("grantedBody", { minutes: Math.round(grantedResult.rewardSeconds / 60) })}
          </p>
        )}

        {stage === AdStage.NoFill && (
          <p role="alert" className="py-4 text-center text-muted-foreground">
            {t("noFillBody")}
          </p>
        )}

        {stage === AdStage.Error && (
          <p role="alert" className="py-4 text-center text-destructive">
            {t("errorBody")}
          </p>
        )}

        {(stage === AdStage.Granted || stage === AdStage.NoFill || stage === AdStage.Error) && (
          <DialogFooter>
            <Button onClick={() => handleOpenChange(false)}>{t("closeButton")}</Button>
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  );
}
