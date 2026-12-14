"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { ParticipantKind } from "@bhetly/types";
import { ApiRequestError } from "@bhetly/client";
import { Button, buttonVariants, Checkbox, Form, Input, Spinner } from "@bhetly/design-system";
import { apiClient } from "@/lib/api-client";
import { ME_QUERY_KEY, useMe } from "@/features/auth/useMe";
import { QuestPanel } from "@/features/quests/QuestPanel";
import { InvitePanel } from "./InvitePanel";

export function AccountSettingsPage() {
  const t = useTranslations("account");
  const queryClient = useQueryClient();
  const meQuery = useMe();
  const isSignedIn = meQuery.data?.kind === ParticipantKind.User;
  const user = meQuery.data?.user ?? null;

  const [nickname, setNickname] = useState("");

  useEffect(() => {
    if (user) setNickname(user.nickname ?? "");
  }, [user]);

  const updateMutation = useMutation({
    mutationFn: apiClient.auth.updateProfile,
    onSuccess: (result) => {
      queryClient.setQueryData(ME_QUERY_KEY, result);
    },
  });

  if (meQuery.isLoading) {
    return (
      <main id="main-content" className="mx-auto max-w-lg px-4 py-16 text-center">
        <Spinner size={28} />
      </main>
    );
  }

  if (!isSignedIn || !user) {
    return (
      <main id="main-content" className="mx-auto max-w-lg px-4 py-16 text-center">
        <p className="mb-4 text-muted-foreground">{t("signInPrompt")}</p>
        <Link href="/login" className={buttonVariants()}>
          {t("signInAction")}
        </Link>
      </main>
    );
  }

  function handleNicknameSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    updateMutation.mutate({ nickname: nickname.trim() });
  }

  return (
    <main id="main-content" className="mx-auto max-w-lg px-4 py-10">
      <h1 className="mb-2 text-2xl font-bold text-foreground">{t("title")}</h1>
      <p className="mb-8 text-muted-foreground">{t("subtitle")}</p>

      <Form onSubmit={handleNicknameSubmit} className="mb-8 max-w-xs">
        <Input
          label={t("nicknameLabel")}
          value={nickname}
          onChange={(event) => setNickname(event.target.value)}
          minLength={2}
          maxLength={24}
        />
        <Button type="submit" isLoading={updateMutation.isPending}>
          {t("nicknameSaveButton")}
        </Button>
      </Form>

      <div className="flex flex-col gap-2 border-t border-border pt-6">
        <Checkbox
          label={t("allowFollowLabel")}
          checked={user.allowFollow}
          onChange={(event) => updateMutation.mutate({ allowFollow: event.target.checked })}
        />
        <p className="pl-9 text-sm text-muted-foreground">{t("allowFollowDescription")}</p>
      </div>

      <InvitePanel />

      <QuestPanel />

      {updateMutation.isSuccess && (
        <p role="status" className="mt-4 text-sm text-success">
          {t("savedStatus")}
        </p>
      )}
      {updateMutation.isError && (
        <p role="alert" className="mt-4 text-sm text-destructive">
          {updateMutation.error instanceof ApiRequestError
            ? updateMutation.error.message
            : t("genericError")}
        </p>
      )}
    </main>
  );
}
