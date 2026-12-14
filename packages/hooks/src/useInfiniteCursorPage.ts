"use client";

import { useInfiniteQuery, type UseInfiniteQueryResult } from "@tanstack/react-query";
import type { CursorPage } from "@nepchat/types";

export interface UseInfiniteCursorPageParams<TItem> {
  queryKey: readonly unknown[];
  fetchPage: (cursor: string | null) => Promise<CursorPage<TItem>>;
  enabled?: boolean;
}

export interface UseInfiniteCursorPageResult<TItem> {
  items: TItem[];
  isLoading: boolean;
  isError: boolean;
  error: unknown;
  isFetchingNextPage: boolean;
  hasNextPage: boolean;
  fetchNextPage: () => void;
}

export function useInfiniteCursorPage<TItem>({
  queryKey,
  fetchPage,
  enabled = true,
}: UseInfiniteCursorPageParams<TItem>): UseInfiniteCursorPageResult<TItem> {
  const query: UseInfiniteQueryResult<{ pages: CursorPage<TItem>[] }> = useInfiniteQuery({
    queryKey,
    queryFn: ({ pageParam }) => fetchPage(pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) => lastPage.nextCursor,
    enabled,
  });

  const items = query.data?.pages.flatMap((page) => page.items) ?? [];

  return {
    items,
    isLoading: query.isLoading,
    isError: query.isError,
    error: query.error,
    isFetchingNextPage: query.isFetchingNextPage,
    hasNextPage: query.hasNextPage ?? false,
    fetchNextPage: () => void query.fetchNextPage(),
  };
}
