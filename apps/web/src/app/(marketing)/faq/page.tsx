import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

const TITLE = "FAQ";
const DESCRIPTION =
  "Common questions about Bhetly: whether it's free, whether you need to sign up, how reporting works, and what happens when your free time runs out.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  openGraph: { title: `${TITLE} · Bhetly`, description: DESCRIPTION },
  twitter: { title: `${TITLE} · Bhetly`, description: DESCRIPTION },
};

export default async function FaqPage() {
  const t = await getTranslations("faq");

  const items = [1, 2, 3, 4, 5, 6, 7, 8].map((n) => ({
    question: t(`q${n}Question`),
    answer: t(`q${n}Answer`),
  }));

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: item.answer,
      },
    })),
  };

  return (
    <main id="main-content" className="mx-auto max-w-3xl px-4 py-14 sm:py-20">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <div className="mb-12 flex flex-col gap-3">
        <span className="font-mono text-xs font-medium tracking-[0.2em] text-muted-foreground uppercase">
          {t("eyebrow")}
        </span>
        <h1 className="font-display text-balance text-4xl font-normal tracking-tight text-foreground sm:text-5xl">
          {t("title")}
        </h1>
      </div>

      <dl className="flex flex-col gap-8">
        {items.map((item) => (
          <div key={item.question} className="border-b border-border pb-8 last:border-b-0">
            <dt className="mb-2 text-lg font-semibold text-foreground">{item.question}</dt>
            <dd className="text-foreground/80">{item.answer}</dd>
          </div>
        ))}
      </dl>
    </main>
  );
}
