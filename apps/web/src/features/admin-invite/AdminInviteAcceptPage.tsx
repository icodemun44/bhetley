"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { ParticipantKind } from "@nepchat/types";
import { ApiRequestError } from "@nepchat/client";
import { Button, buttonVariants, Spinner } from "@nepchat/design-system";
import { apiClient } from "@/lib/api-client";
import { getAdminUrl } from "@/features/auth/redirects";
import { GoogleSignInButton } from "@/features/auth/GoogleSignInButton";

export interface AdminInviteAcceptPageProps {
  token: string | null;
}

export function AdminInviteAcceptPage({ token }: AdminInviteAcceptPageProps) {
  const t = useTranslations("adminInvite");
  const queryClient = useQueryClient();

  const meQuery = useQuery({ queryKey: ["me"], queryFn: () => apiClient.auth.me() });

  const acceptMutation = useMutation({
    mutationFn: (inviteToken: string) => apiClient.admin.acceptInvite(inviteToken),
  });

  async function handleSignOut(): Promise<void> {
    await apiClient.auth.logout();
    await queryClient.invalidateQueries({ queryKey: ["me"] });
  }

  if (!token) {
    return (
      <main id="main-content" className="mx-auto max-w-md px-4 py-24 text-center">
        <h1 className="mb-2 text-balance text-2xl font-bold text-foreground">{t("title")}</h1>
        <p className="text-destructive">{t("missingToken")}</p>
      </main>
    );
  }

  if (meQuery.isLoading) {
    return (
      <main id="main-content" className="mx-auto max-w-md px-4 py-24 text-center">
        <Spinner size={28} />
        <p className="mt-4 text-muted-foreground">{t("checking")}</p>
      </main>
    );
  }

  if (acceptMutation.isSuccess) {
    return (
      <main id="main-content" className="mx-auto max-w-md px-4 py-24 text-center">
        <h1 className="mb-2 text-balance text-2xl font-bold text-foreground">
          {t("successTitle")}
        </h1>
        <p className="mb-6 text-muted-foreground">{t("successBody")}</p>
        <a href={getAdminUrl()} className={buttonVariants()}>
          {t("goToAdmin")}
        </a>
      </main>
    );
  }

  const isSignedIn = meQuery.data?.kind === ParticipantKind.User;

  if (!isSignedIn) {
    const returnTo = `/admin-invite?token=${encodeURIComponent(token)}`;

    return (
      <main id="main-content" className="mx-auto max-w-md px-4 py-24">
        <h1 className="mb-2 text-balance text-2xl font-bold text-foreground">{t("title")}</h1>
        <p className="mb-6 text-muted-foreground">{t("signInPrompt")}</p>

        <GoogleSignInButton
          returnTo={returnTo}
          tosLabel={t("tosLabel")}
          ageLabel={t("ageLabel")}
          signInLabel={t("signInButton")}
        />
      </main>
    );
  }

  return (
    <main id="main-content" className="mx-auto max-w-md px-4 py-24 text-center">
      <h1 className="mb-6 text-balance text-2xl font-bold text-foreground">{t("title")}</h1>

      {acceptMutation.isError && (
        <p role="alert" className="mb-4 text-sm text-destructive">
          {acceptMutation.error instanceof ApiRequestError
            ? acceptMutation.error.message
            : t("acceptError")}
        </p>
      )}

      <div className="flex flex-col items-center gap-3">
        <Button isLoading={acceptMutation.isPending} onClick={() => acceptMutation.mutate(token)}>
          {t("acceptButton")}
        </Button>
        <Button variant="ghost" onClick={() => void handleSignOut()}>
          {t("signOutButton")}
        </Button>
      </div>
    </main>
  );
}
