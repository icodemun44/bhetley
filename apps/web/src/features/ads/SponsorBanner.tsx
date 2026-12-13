"use client";

import { useQuery } from "@tanstack/react-query";
import { apiClient } from "@/lib/api-client";

export function SponsorBanner() {
  const bannerQuery = useQuery({
    queryKey: ["sponsor-banner-public"],
    queryFn: () => apiClient.usage.getPublicSponsorBanner(),
    staleTime: 5 * 60 * 1000,
  });

  const banner = bannerQuery.data;
  if (!banner?.enabled || !banner.text) return null;

  const content = (
    <p className="text-sm text-muted-foreground">
      <span className="font-semibold text-foreground">Sponsored</span> — {banner.text}
    </p>
  );

  return (
    <div className="mt-4 rounded-lg border border-border bg-card px-4 py-3">
      {banner.linkUrl ? (
        <a
          href={banner.linkUrl}
          target="_blank"
          rel="noopener noreferrer sponsored"
          className="hover:underline"
        >
          {content}
        </a>
      ) : (
        content
      )}
    </div>
  );
}
