import type { Metadata } from "next";
import { LegalPageLayout } from "@nepchat/design-system";
import { termsContent } from "@/features/legal/legal-content";

export const metadata: Metadata = {
  title: "Terms of Service",
  description: "Bhetly's Terms of Service.",
  robots: { index: false, follow: true },
};

export default function Page() {
  return (
    <LegalPageLayout
      title="Terms of Service"
      lastUpdated={termsContent.lastUpdated}
      intro={<p>{termsContent.disclaimer}</p>}
      sections={termsContent.sections.map((section) => ({
        id: section.id,
        heading: section.heading,
        body: section.paragraphs.map((paragraph, index) => (
          <p key={`${section.id}-${index}`}>{paragraph}</p>
        )),
      }))}
    />
  );
}
