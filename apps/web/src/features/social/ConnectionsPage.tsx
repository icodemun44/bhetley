"use client";

import { useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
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
  Following: "following",
  Followers: "followers",
} as const;
type ConnectionsTab = (typeof ConnectionsTab)[keyof typeof ConnectionsTab];

export function ConnectionsPage() {
  const t = useTranslations("social");
  const [tab, setTab] = useState<ConnectionsTab>(ConnectionsTab.Following);
  const queryClient = useQueryClient();

  const meQuery = useQuery({ queryKey: ["me"], queryFn: () => apiClient.auth.me() });
  const isSignedIn = meQuery.data?.kind === ParticipantKind.User;

  const following = useInfiniteCursorPage({
    queryKey: ["social", "following"],
    fetchPage: (cursor) => apiClient.social.listFollowing(cursor),
    enabled: isSignedIn,
  });
  const followers = useInfiniteCursorPage({
    queryKey: ["social", "followers"],
    fetchPage: (cursor) => apiClient.social.listFollowers(cursor),
    enabled: isSignedIn,
  });

  const unfollowMutation = useMutation({
    mutationFn: (userId: string) => apiClient.social.unfollow(userId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["social", "following"] });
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

  const active = tab === ConnectionsTab.Following ? following : followers;

  return (
    <main id="main-content" className="mx-auto max-w-2xl px-4 py-10">
      <LiveRegion message={t("connectionsTitle")} />
      <h1 className="mb-6 text-2xl font-bold text-foreground">{t("connectionsTitle")}</h1>

      <div role="tablist" className="mb-6 flex gap-2 border-b border-border">
        <TabButton
          isActive={tab === ConnectionsTab.Following}
          onClick={() => setTab(ConnectionsTab.Following)}
        >
          {t("followingTab")}
        </TabButton>
        <TabButton
          isActive={tab === ConnectionsTab.Followers}
          onClick={() => setTab(ConnectionsTab.Followers)}
        >
          {t("followersTab")}
        </TabButton>
      </div>

      {active.isLoading && <Spinner size={24} />}
      {active.isError && <p className="text-destructive">{t("dmLoadError")}</p>}
      {!active.isLoading && active.items.length === 0 && (
        <p className="text-muted-foreground">
          {tab === ConnectionsTab.Following ? t("emptyFollowing") : t("emptyFollowers")}
        </p>
      )}

      <ul className="flex flex-col gap-2">
        {active.items.map((connection) => (
          <li
            key={connection.userId}
            className="flex items-center justify-between gap-3 rounded-xl border border-border bg-card p-3"
          >
            <span className="flex min-w-0 items-center gap-3">
              <Avatar className="size-9 rounded-full bg-muted">
                <AvatarFallback className="text-sm font-semibold">
                  {(connection.nickname ?? "Member").charAt(0).toUpperCase()}
                </AvatarFallback>
              </Avatar>
              <span className="min-w-0 truncate font-medium text-foreground">
                {connection.nickname ?? "Member"}
              </span>
            </span>
            <span className="flex shrink-0 gap-2">
              <Link
                href={`/connections/${connection.userId}`}
                className={buttonVariants({ size: "sm", variant: "secondary" })}
              >
                {t("messageButton")}
              </Link>
              {tab === ConnectionsTab.Following && (
                <Button
                  size="sm"
                  variant="ghost"
                  isLoading={
                    unfollowMutation.isPending && unfollowMutation.variables === connection.userId
                  }
                  onClick={() => unfollowMutation.mutate(connection.userId)}
                >
                  {t("unfollowButton")}
                </Button>
              )}
            </span>
          </li>
        ))}
      </ul>

      {active.hasNextPage && (
        <Button
          variant="secondary"
          className="mt-4"
          onClick={active.fetchNextPage}
          disabled={active.isFetchingNextPage}
        >
          {t("loadMore")}
        </Button>
      )}
    </main>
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
