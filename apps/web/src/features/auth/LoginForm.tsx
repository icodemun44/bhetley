"use client";

import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { GoogleSignInButton } from "./GoogleSignInButton";

export function LoginForm() {
  const t = useTranslations("auth");
  const searchParams = useSearchParams();
  const oauthFailed = searchParams.get("oauthError") === "1";

  return (
    <div className="flex flex-col gap-6 rounded-2xl border border-border bg-card p-6 shadow-sm sm:p-8">
      <div className="flex flex-col gap-1.5 text-center">
        <h1 className="text-2xl font-bold text-balance text-foreground">{t("title")}</h1>
        <p className="text-sm text-muted-foreground">{t("subtitle")}</p>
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
        ageLabel={t("ageLabel")}
        signInLabel={t("signInButton")}
      />
    </div>
  );
}
