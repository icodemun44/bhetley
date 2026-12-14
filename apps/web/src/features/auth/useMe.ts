"use client";

import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import type { MeResult } from "@nepchat/client";
import { apiClient } from "@/lib/api-client";

export const ME_QUERY_KEY = ["me"] as const;

const ME_STALE_TIME_MS = 5 * 60 * 1000;

export const meQueryOptions = {
  queryKey: ME_QUERY_KEY,
  queryFn: () => apiClient.auth.me(),
  staleTime: ME_STALE_TIME_MS,
};

export function useMe(): UseQueryResult<MeResult> {
  return useQuery(meQueryOptions);
}
