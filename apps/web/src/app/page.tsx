import { getTranslations } from "next-intl/server";

export default async function LandingPage() {
  const t = await getTranslations();

  return (
    <main className="page-shell">
      <h1 className="page-shell__title">{t("landing.title")}</h1>
      <p className="page-shell__subtitle">{t("landing.subtitle")}</p>
      <p className="page-shell__notice">{t("landing.ageNotice")}</p>
    </main>
  );
}
