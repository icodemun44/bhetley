import Link from "next/link";
import { Video } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { buttonVariants } from "@nepchat/design-system";

export default async function LandingPage() {
  const t = await getTranslations();

  return (
    <main
      id="main-content"
      className="flex min-h-[calc(100vh-4rem)] flex-col items-center justify-center px-4 py-16 text-center"
    >
      <div className="flex max-w-xl flex-col items-center gap-6">
        <h1 className="text-balance text-4xl font-bold text-foreground sm:text-5xl">
          {t("landing.title")}
        </h1>
        <p className="text-balance text-lg text-muted-foreground">{t("landing.subtitle")}</p>
        <Link href="/chat" className={buttonVariants({ size: "lg" })}>
          <Video size={20} aria-hidden="true" />
          {t("common.startChat")}
        </Link>
        <p className="text-sm text-muted-foreground">{t("landing.ageNotice")}</p>
      </div>
    </main>
  );
}
