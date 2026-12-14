"use client";

import { useQuery } from "@tanstack/react-query";
import type { SponsorBannerSlot } from "@nepchat/types";
import { apiClient } from "@/lib/api-client";

export interface SponsorBannerProps {
  slot: SponsorBannerSlot;
}

export function SponsorBanner({ slot }: SponsorBannerProps) {
  const bannersQuery = useQuery({
    queryKey: ["sponsor-banners-public"],
    queryFn: () => apiClient.usage.getPublicSponsorBanners(),
    staleTime: 5 * 60 * 1000,
  });

  const banner = bannersQuery.data?.[slot];
  if (!banner?.enabled || !banner.text) return null;

  const content = (
    <p className="text-sm text-muted-foreground">
      <span className="font-semibold text-foreground">Sponsored</span> — {banner.text}
    </p>
  );

  return (
    <div className="rounded-2xl border border-border bg-card p-3">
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
