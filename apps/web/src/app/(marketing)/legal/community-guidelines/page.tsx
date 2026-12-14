import type { Metadata } from "next";
import { LegalPageLayout } from "@nepchat/design-system";
import { communityGuidelinesContent } from "@/features/legal/legal-content";

export const metadata: Metadata = {
  title: "Community Guidelines",
  description: "Bhetly's Community Guidelines.",
  robots: { index: false, follow: true },
};

export default function Page() {
  return (
    <LegalPageLayout
      title="Community Guidelines"
      lastUpdated={communityGuidelinesContent.lastUpdated}
      intro={<p>{communityGuidelinesContent.disclaimer}</p>}
      sections={communityGuidelinesContent.sections.map((section) => ({
        id: section.id,
        heading: section.heading,
        body: section.paragraphs.map((paragraph, index) => (
          <p key={`${section.id}-${index}`}>{paragraph}</p>
        )),
      }))}
    />
  );
}
