"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { useQuery } from "@tanstack/react-query";
import { Copy, Users } from "lucide-react";
import { Button, Spinner } from "@bhetly/design-system";
import { apiClient } from "@/lib/api-client";

const REFERRAL_SUMMARY_QUERY_KEY = ["referrals", "me"];

export function InvitePanel() {
  const t = useTranslations("invite");
  const [copyStatus, setCopyStatus] = useState<string | null>(null);

  const summaryQuery = useQuery({
    queryKey: REFERRAL_SUMMARY_QUERY_KEY,
    queryFn: () => apiClient.referrals.getSummary(),
  });

  async function handleCopy(url: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(url);
      setCopyStatus(t("copiedStatus"));
    } catch {
      setCopyStatus(t("copyFailedStatus"));
    }
  }

  return (
    <div className="flex flex-col gap-4 border-t border-border pt-6">
      <div className="flex items-center gap-2">
        <Users size={18} strokeWidth={2} className="text-primary" aria-hidden="true" />
        <h2 className="text-xl font-bold text-foreground">{t("title")}</h2>
      </div>
      <p className="text-sm text-muted-foreground">{t("description")}</p>

      {summaryQuery.isPending && <Spinner size={20} />}

      {summaryQuery.isSuccess && (
        <>
          <div className="flex flex-col gap-2 rounded-xl border border-border p-3 sm:flex-row sm:items-center">
            <code className="flex-1 truncate text-sm text-foreground">
              {summaryQuery.data.shareUrl}
            </code>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => handleCopy(summaryQuery.data.shareUrl)}
            >
              <span className="flex items-center gap-1.5">
                <Copy size={14} strokeWidth={2} aria-hidden="true" />
                {t("copyButton")}
              </span>
            </Button>
          </div>

          {copyStatus && (
            <p role="status" className="text-sm text-muted-foreground">
              {copyStatus}
            </p>
          )}

          <div className="grid grid-cols-3 gap-3 text-center">
            <div className="rounded-xl border border-border p-3">
              <p className="text-lg font-bold text-foreground">{summaryQuery.data.referredCount}</p>
              <p className="text-xs text-muted-foreground">{t("invitedStat")}</p>
            </div>
            <div className="rounded-xl border border-border p-3">
              <p className="text-lg font-bold text-foreground">
                {summaryQuery.data.activatedCount}
              </p>
              <p className="text-xs text-muted-foreground">{t("joinedStat")}</p>
            </div>
            <div className="rounded-xl border border-border p-3">
              <p className="text-lg font-bold text-foreground">{summaryQuery.data.coinsEarned}</p>
              <p className="text-xs text-muted-foreground">{t("coinsStat")}</p>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
