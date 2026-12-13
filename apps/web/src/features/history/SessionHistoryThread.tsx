"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useInfiniteCursorPage } from "@nepchat/hooks";
import { ApiRequestError } from "@nepchat/client";
import { ApiErrorCode, ParticipantKind } from "@nepchat/types";
import { buttonVariants, LiveRegion, MessageThread, Spinner } from "@nepchat/design-system";
import { apiClient } from "@/lib/api-client";

export function SessionHistoryThread({ sessionId }: { sessionId: string }) {
  const t = useTranslations("history");

  const meQuery = useQuery({ queryKey: ["me"], queryFn: () => apiClient.auth.me() });
  const isSignedIn = meQuery.data?.kind === ParticipantKind.User;

  const thread = useInfiniteCursorPage({
    queryKey: ["chat-history", sessionId, "messages"],
    fetchPage: (cursor) => apiClient.chatHistory.listSessionMessages(sessionId, cursor),
    enabled: isSignedIn,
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

  const isForbidden =
    thread.error instanceof ApiRequestError && thread.error.code === ApiErrorCode.Forbidden;
  const isNotFound =
    thread.error instanceof ApiRequestError && thread.error.code === ApiErrorCode.NotFound;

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

  const messages = [...thread.items].reverse().map((message) => ({
    id: message.id,
    body: message.body,
    isSelf: message.isSelf,
  }));

  return (
    <main
      id="main-content"
      className="mx-auto flex h-[calc(100vh-5rem)] max-w-2xl flex-col px-4 py-6"
    >
      <LiveRegion message={t("title")} />
      <div className="mb-4 flex items-center justify-between">
        <h1 className="text-xl font-bold text-foreground">{t("title")}</h1>
        <Link href="/history" className="text-sm text-muted-foreground hover:text-foreground">
          {t("backToHistory")}
        </Link>
      </div>

      {thread.isLoading ? (
        <div className="flex flex-1 items-center justify-center">
          <Spinner size={24} />
        </div>
      ) : isNotFound ? (
        <p className="flex-1 text-center text-destructive">{t("notFound")}</p>
      ) : thread.isError ? (
        <p className="flex-1 text-center text-destructive">{t("loadError")}</p>
      ) : (
        <div className="flex flex-1 flex-col overflow-hidden rounded-xl border border-border bg-card">
          <MessageThread messages={messages} emptyLabel={t("empty")} />
        </div>
      )}

      {thread.hasNextPage && (
        <button
          type="button"
          onClick={thread.fetchNextPage}
          disabled={thread.isFetchingNextPage}
          className="mt-3 text-sm text-muted-foreground hover:text-foreground"
        >
          {t("loadOlder")}
        </button>
      )}
    </main>
  );
}
