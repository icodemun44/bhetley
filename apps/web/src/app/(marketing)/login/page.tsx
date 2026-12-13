import type { Metadata } from "next";
import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { LoginForm } from "@/features/auth/LoginForm";

export const metadata: Metadata = {
  title: "Sign in",
  description: "Sign in to NepChat with your phone number.",
  robots: { index: false, follow: true },
};

export default async function LoginPage() {
  const t = await getTranslations();

  return (
    <main
      id="main-content"
      className="mx-auto flex min-h-[calc(100vh-4rem)] w-full max-w-md flex-col justify-center px-4 py-16"
    >
      <h1 className="mb-6 text-2xl font-bold text-foreground">{t("common.signIn")}</h1>
      <Suspense fallback={null}>
        <LoginForm />
      </Suspense>
    </main>
  );
}
