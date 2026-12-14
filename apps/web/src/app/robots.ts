import type { MetadataRoute } from "next";
import { getSiteUrl } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  const siteUrl = getSiteUrl();

  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: [
          "/api/",
          "/chat",
          "/login",
          "/account",
          "/coins",
          "/history",
          "/connections",
          "/payments",
          "/admin-invite",
        ],
      },
    ],
    sitemap: `${siteUrl}/sitemap.xml`,
  };
}
