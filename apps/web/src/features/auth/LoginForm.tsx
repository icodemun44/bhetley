"use client";

import { useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { ParticipantKind } from "@nepchat/types";
import { Logo } from "@nepchat/design-system";
import { useMe } from "./useMe";
import { GoogleSignInButton } from "./GoogleSignInButton";

export function LoginForm() {
  const t = useTranslations("auth");
  const router = useRouter();
  const searchParams = useSearchParams();
  const oauthFailed = searchParams.get("oauthError") === "1";
  const meQuery = useMe();
  const isSignedIn = meQuery.data?.kind === ParticipantKind.User;

  useEffect(() => {
    if (isSignedIn) router.replace("/");
  }, [isSignedIn, router]);

  if (isSignedIn) return null;

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-4">
        <Logo showWordmark={false} size={44} />
        <h1 className="font-display text-balance text-4xl font-normal tracking-tight text-foreground">
          {t("title")}
        </h1>
        <p className="text-base text-muted-foreground">{t("subtitle")}</p>
      </div>

      {oauthFailed && (
        <p
          role="alert"
          aria-live="polite"
          className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
        >
          {t("oauthError")}
        </p>
      )}

      <GoogleSignInButton
        tosLabel={t("tosLabel")}
        tosLinkLabel={t("tosLinkLabel")}
        signInLabel={t("signInButton")}
      />
    </div>
  );
}
