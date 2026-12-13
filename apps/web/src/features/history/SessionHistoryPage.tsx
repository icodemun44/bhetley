"use client";

import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useInfiniteCursorPage } from "@nepchat/hooks";
import { ApiRequestError, type SessionHistoryPartner } from "@nepchat/client";
import { ApiErrorCode, ChatMode, ParticipantKind } from "@nepchat/types";
import { Button, buttonVariants, LiveRegion, Spinner } from "@nepchat/design-system";
import { apiClient } from "@/lib/api-client";

const HISTORY_QUERY_KEY = ["chat-history"];
const VISIBILITY_QUERY_KEY = ["chat-history-visibility"];

export function SessionHistoryPage() {
  const t = useTranslations("history");
  const tChat = useTranslations("chat");
  const tSocial = useTranslations("social");
  const queryClient = useQueryClient();

  const meQuery = useQuery({ queryKey: ["me"], queryFn: () => apiClient.auth.me() });
  const isSignedIn = meQuery.data?.kind === ParticipantKind.User;

  const history = useInfiniteCursorPage({
    queryKey: HISTORY_QUERY_KEY,
    fetchPage: (cursor) => apiClient.chatHistory.listSessionHistory(cursor),
    enabled: isSignedIn,
  });

  const isForbidden =
    history.error instanceof ApiRequestError && history.error.code === ApiErrorCode.Forbidden;

  const followMutation = useMutation({
    mutationFn: (userId: string) => apiClient.social.follow(userId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: HISTORY_QUERY_KEY });
    },
  });

  if (meQuery.isLoading) {
    return (
      <main id="main-content" className="mx-auto max-w-2xl px-4 py-16 text-center">
        <Spinner size={28} />
      </main>
    );
  }

  if (!isSignedIn) {
    return (
      <main id="main-content" className="mx-auto max-w-2xl px-4 py-16 text-center">
        <p className="mb-4 text-muted-foreground">{t("signInPrompt")}</p>
        <Link href="/login" className={buttonVariants()}>
          {t("signInAction")}
        </Link>
      </main>
    );
  }

  if (isForbidden) {
    return (
      <main id="main-content" className="mx-auto max-w-2xl px-4 py-16 text-center">
        <p className="mb-4 text-muted-foreground">{t("premiumRequired")}</p>
        <Link href="/pricing" className={buttonVariants()}>
          {t("upgradeAction")}
        </Link>
      </main>
    );
  }

  return (
    <main id="main-content" className="mx-auto max-w-2xl px-4 py-10">
      <LiveRegion message={t("title")} />
      <h1 className="mb-2 text-2xl font-bold text-foreground">{t("title")}</h1>
      <p className="mb-6 text-muted-foreground">{t("subtitle")}</p>

      <VisibilityToggle />

      {history.isLoading && <Spinner size={24} />}
      {history.isError && !isForbidden && <p className="text-destructive">{t("loadError")}</p>}
      {!history.isLoading && !history.isError && history.items.length === 0 && (
        <p className="text-muted-foreground">{t("empty")}</p>
      )}

      <ul className="flex flex-col gap-2">
        {history.items.map((session) => {
          const partner = session.partner;
          return (
            <li
              key={session.id}
              className="flex flex-col gap-2 rounded-xl border border-border bg-card p-3"
            >
              <Link
                href={`/history/${session.id}`}
                className="flex items-center justify-between gap-3 hover:opacity-80"
              >
                <span className="min-w-0">
                  <span className="block font-medium text-foreground">
                    {session.mode === ChatMode.Video ? t("modeVideo") : t("modeText")}
                  </span>
                  <span className="block text-sm text-muted-foreground">
                    {new Date(session.startedAt).toLocaleString()}
                  </span>
                </span>
                {session.endReason && (
                  <span className="shrink-0 text-xs text-muted-foreground">
                    {tChat(`endReasons.${session.endReason}`)}
                  </span>
                )}
              </Link>

              {partner ? (
                <PartnerRow
                  partner={partner}
                  onFollow={() => followMutation.mutate(partner.userId)}
                  isFollowLoading={
                    followMutation.isPending && followMutation.variables === partner.userId
                  }
                  followLabel={tSocial("followButton")}
                  messageLabel={tSocial("messageButton")}
                />
              ) : (
                <span className="text-sm text-muted-foreground">{t("anonymousPartner")}</span>
              )}
            </li>
          );
        })}
      </ul>

      {history.hasNextPage && (
        <Button
          variant="secondary"
          className="mt-4"
          onClick={history.fetchNextPage}
          disabled={history.isFetchingNextPage}
        >
          {t("loadMore")}
        </Button>
      )}
    </main>
  );
}

function PartnerRow({
  partner,
  onFollow,
  isFollowLoading,
  followLabel,
  messageLabel,
}: {
  partner: SessionHistoryPartner;
  onFollow: () => void;
  isFollowLoading: boolean;
  followLabel: string;
  messageLabel: string;
}) {
  return (
    <div className="flex items-center justify-between gap-3 border-t border-border pt-2">
      <span className="truncate text-sm font-medium text-foreground">
        {partner.nickname ?? "Member"}
      </span>
      {partner.isFollowing ? (
        <Link
          href={`/connections/${partner.userId}`}
          className={buttonVariants({ size: "sm", variant: "secondary" })}
        >
          {messageLabel}
        </Link>
      ) : (
        <Button size="sm" variant="secondary" isLoading={isFollowLoading} onClick={onFollow}>
          {followLabel}
        </Button>
      )}
    </div>
  );
}

function VisibilityToggle() {
  const t = useTranslations("history");
  const queryClient = useQueryClient();

  const visibilityQuery = useQuery({
    queryKey: VISIBILITY_QUERY_KEY,
    queryFn: () => apiClient.chatHistory.getHistoryVisibility(),
  });

  const toggleMutation = useMutation({
    mutationFn: (hidden: boolean) => apiClient.chatHistory.setHistoryVisibility(hidden),
    onSuccess: (result) => {
      queryClient.setQueryData(VISIBILITY_QUERY_KEY, result);
    },
  });

  if (!visibilityQuery.isSuccess) return null;

  const hidden = toggleMutation.isPending
    ? (toggleMutation.variables ?? visibilityQuery.data.hidden)
    : visibilityQuery.data.hidden;

  return (
    <label className="mb-6 flex items-center gap-2 rounded-xl border border-border bg-card p-3 text-sm text-foreground">
      <input
        type="checkbox"
        checked={hidden}
        onChange={(event) => toggleMutation.mutate(event.target.checked)}
        className="size-4 rounded border-input accent-primary"
      />
      {t("hideFromHistoryToggle")}
    </label>
  );
}
