"use client";

import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useInfiniteCursorPage } from "@nepchat/hooks";
import { ParticipantKind } from "@nepchat/types";
import {
  buttonVariants,
  LiveRegion,
  MessageComposer,
  MessageThread,
  Spinner,
} from "@nepchat/design-system";
import { apiClient } from "@/lib/api-client";

export function DirectMessageThread({ userId }: { userId: string }) {
  const t = useTranslations("social");
  const queryClient = useQueryClient();

  const meQuery = useQuery({ queryKey: ["me"], queryFn: () => apiClient.auth.me() });
  const isSignedIn = meQuery.data?.kind === ParticipantKind.User;

  const thread = useInfiniteCursorPage({
    queryKey: ["social", "messages", userId],
    fetchPage: (cursor) => apiClient.social.listDirectMessages(userId, cursor),
    enabled: isSignedIn,
  });

  const sendMutation = useMutation({
    mutationFn: (body: string) => apiClient.social.sendDirectMessage(userId, body),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["social", "messages", userId] });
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
      <LiveRegion message={t("messagesTitle")} />
      <div className="mb-4 flex items-center justify-between">
        <h1 className="text-xl font-bold text-foreground">{t("messagesTitle")}</h1>
        <Link href="/connections" className="text-sm text-muted-foreground hover:text-foreground">
          {t("backToConnections")}
        </Link>
      </div>

      {thread.isLoading ? (
        <div className="flex flex-1 items-center justify-center">
          <Spinner size={24} />
        </div>
      ) : thread.isError ? (
        <p className="flex-1 text-center text-destructive">{t("dmLoadError")}</p>
      ) : (
        <div className="flex flex-1 flex-col overflow-hidden rounded-xl border border-border bg-card">
          <MessageThread messages={messages} emptyLabel={t("dmEmpty")} />
          <MessageComposer
            onSend={(body) => sendMutation.mutate(body)}
            placeholder={t("dmPlaceholder")}
            sendLabel={t("sendButton")}
            isSending={sendMutation.isPending}
          />
          {sendMutation.isError && (
            <p className="px-4 pb-3 text-sm text-destructive">{t("dmSendError")}</p>
          )}
        </div>
      )}
    </main>
  );
}
