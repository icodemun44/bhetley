"use client";

import { useState } from "react";
import Link from "next/link";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useMe } from "@/features/auth/useMe";
import { useTranslations } from "next-intl";
import { useInfiniteCursorPage } from "@nepchat/hooks";
import { ParticipantKind } from "@nepchat/types";
import {
  Avatar,
  AvatarFallback,
  Button,
  buttonVariants,
  cn,
  LiveRegion,
  Spinner,
} from "@nepchat/design-system";
import { apiClient } from "@/lib/api-client";

const ConnectionsTab = {
  Friends: "friends",
  Requests: "requests",
} as const;
type ConnectionsTab = (typeof ConnectionsTab)[keyof typeof ConnectionsTab];

export function ConnectionsPage() {
  const t = useTranslations("social");
  const [tab, setTab] = useState<ConnectionsTab>(ConnectionsTab.Friends);
  const queryClient = useQueryClient();

  const meQuery = useMe();
  const isSignedIn = meQuery.data?.kind === ParticipantKind.User;

  const friends = useInfiniteCursorPage({
    queryKey: ["social", "connections"],
    fetchPage: (cursor) => apiClient.social.listConnections(cursor),
    enabled: isSignedIn,
  });
  const requests = useInfiniteCursorPage({
    queryKey: ["social", "connections", "requests"],
    fetchPage: (cursor) => apiClient.social.listIncomingRequests(cursor),
    enabled: isSignedIn,
  });

  const removeMutation = useMutation({
    mutationFn: (userId: string) => apiClient.social.removeConnection(userId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["social", "connections"] });
    },
  });

  const acceptMutation = useMutation({
    mutationFn: (userId: string) => apiClient.social.acceptFollowRequest(userId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["social", "connections"] });
    },
  });

  const declineMutation = useMutation({
    mutationFn: (userId: string) => apiClient.social.removeConnection(userId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["social", "connections", "requests"] });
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

  return (
    <main id="main-content" className="mx-auto max-w-2xl px-4 py-10">
      <LiveRegion message={t("connectionsTitle")} />
      <h1 className="mb-6 text-2xl font-bold text-foreground">{t("connectionsTitle")}</h1>

      <div role="tablist" className="mb-6 flex gap-2 border-b border-border">
        <TabButton
          isActive={tab === ConnectionsTab.Friends}
          onClick={() => setTab(ConnectionsTab.Friends)}
        >
          {t("friendsTab")}
        </TabButton>
        <TabButton
          isActive={tab === ConnectionsTab.Requests}
          onClick={() => setTab(ConnectionsTab.Requests)}
        >
          {t("requestsTab")}
        </TabButton>
      </div>

      {tab === ConnectionsTab.Friends && (
        <>
          {friends.isLoading && <Spinner size={24} />}
          {friends.isError && <p className="text-destructive">{t("dmLoadError")}</p>}
          {!friends.isLoading && friends.items.length === 0 && (
            <p className="text-muted-foreground">{t("emptyFriends")}</p>
          )}

          <ul className="flex flex-col gap-2">
            {friends.items.map((connection) => (
              <li
                key={connection.userId}
                className="flex items-center justify-between gap-3 rounded-xl border border-border bg-card p-3"
              >
                <ConnectionIdentity nickname={connection.nickname} />
                <span className="flex shrink-0 gap-2">
                  <Link
                    href={`/connections/${connection.userId}`}
                    className={buttonVariants({ size: "sm", variant: "secondary" })}
                  >
                    {t("messageButton")}
                  </Link>
                  <Button
                    size="sm"
                    variant="ghost"
                    isLoading={
                      removeMutation.isPending && removeMutation.variables === connection.userId
                    }
                    onClick={() => removeMutation.mutate(connection.userId)}
                  >
                    {t("removeButton")}
                  </Button>
                </span>
              </li>
            ))}
          </ul>

          {friends.hasNextPage && (
            <Button
              variant="secondary"
              className="mt-4"
              onClick={friends.fetchNextPage}
              disabled={friends.isFetchingNextPage}
            >
              {t("loadMore")}
            </Button>
          )}
        </>
      )}

      {tab === ConnectionsTab.Requests && (
        <>
          {requests.isLoading && <Spinner size={24} />}
          {requests.isError && <p className="text-destructive">{t("dmLoadError")}</p>}
          {!requests.isLoading && requests.items.length === 0 && (
            <p className="text-muted-foreground">{t("emptyRequests")}</p>
          )}

          <ul className="flex flex-col gap-2">
            {requests.items.map((request) => (
              <li
                key={request.userId}
                className="flex items-center justify-between gap-3 rounded-xl border border-border bg-card p-3"
              >
                <ConnectionIdentity nickname={request.nickname} />
                <span className="flex shrink-0 gap-2">
                  <Button
                    size="sm"
                    isLoading={
                      acceptMutation.isPending && acceptMutation.variables === request.userId
                    }
                    onClick={() => acceptMutation.mutate(request.userId)}
                  >
                    {t("acceptButton")}
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    isLoading={
                      declineMutation.isPending && declineMutation.variables === request.userId
                    }
                    onClick={() => declineMutation.mutate(request.userId)}
                  >
                    {t("declineButton")}
                  </Button>
                </span>
              </li>
            ))}
          </ul>

          {requests.hasNextPage && (
            <Button
              variant="secondary"
              className="mt-4"
              onClick={requests.fetchNextPage}
              disabled={requests.isFetchingNextPage}
            >
              {t("loadMore")}
            </Button>
          )}
        </>
      )}
    </main>
  );
}

function ConnectionIdentity({ nickname }: { nickname: string | null }) {
  return (
    <span className="flex min-w-0 items-center gap-3">
      <Avatar className="size-9 rounded-full bg-muted">
        <AvatarFallback className="text-sm font-semibold">
          {(nickname ?? "Member").charAt(0).toUpperCase()}
        </AvatarFallback>
      </Avatar>
      <span className="min-w-0 truncate font-medium text-foreground">{nickname ?? "Member"}</span>
    </span>
  );
}

function TabButton({
  isActive,
  onClick,
  children,
}: {
  isActive: boolean;
  onClick: () => void;
  children: string;
}) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={isActive}
      onClick={onClick}
      className={cn(
        "border-b-2 px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
        isActive ? "border-primary text-foreground" : "border-transparent text-muted-foreground",
      )}
    >
      {children}
    </button>
  );
}
