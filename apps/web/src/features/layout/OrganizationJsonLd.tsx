import { getSiteUrl } from "@/lib/site";

export function OrganizationJsonLd() {
  const siteUrl = getSiteUrl();

  const data = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": `${siteUrl}/#organization`,
        name: "Bhetly",
        url: siteUrl,
        logo: `${siteUrl}/icon.svg`,
        areaServed: {
          "@type": "Country",
          name: "Nepal",
        },
      },
      {
        "@type": "WebSite",
        "@id": `${siteUrl}/#website`,
        url: siteUrl,
        name: "Bhetly",
        description: "Anonymous one-to-one video and text chat for people in Nepal.",
        publisher: { "@id": `${siteUrl}/#organization` },
        inLanguage: ["en", "ne"],
      },
    ],
  };

  return (
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }} />
  );
}
