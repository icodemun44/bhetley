import type { Metadata } from "next";
import { LegalPageLayout } from "@nepchat/design-system";
import { privacyContent } from "@/features/legal/legal-content";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "Bhetly's Privacy Policy.",
  robots: { index: false, follow: true },
};

export default function Page() {
  return (
    <LegalPageLayout
      title="Privacy Policy"
      lastUpdated={privacyContent.lastUpdated}
      intro={<p>{privacyContent.disclaimer}</p>}
      sections={privacyContent.sections.map((section) => ({
        id: section.id,
        heading: section.heading,
        body: section.paragraphs.map((paragraph, index) => (
          <p key={`${section.id}-${index}`}>{paragraph}</p>
        )),
      }))}
    />
  );
}
