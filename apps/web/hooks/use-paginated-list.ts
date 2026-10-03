"use client";

import useSWRInfinite from "swr/infinite";
import { useCallback, useEffect, useState } from "react";
import {
  buildPaginatedParams,
  keyBuilder,
  PaginatedParams,
  processPaginatedResult,
} from "@/lib/pagination";

type UsePaginatedListProps = {
  endpoint: string;
  params?: Record<string, string>;
  initialParams?: Partial<PaginatedParams>;
};

export function usePaginatedList<T>({
  endpoint,
  params: extraParams,
  initialParams,
}: UsePaginatedListProps) {
  const [activePage, setActivePage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [params, setParams] = useState<PaginatedParams>(
    buildPaginatedParams(initialParams),
  );

  const { data, error, isLoading, mutate, setSize } = useSWRInfinite<T[]>(
    (index) => keyBuilder(index, endpoint, params, extraParams),
    async (url: string) => {
      const response = await fetch(url);
      if (!response.ok) {
        throw new Error(response.statusText);
      }

      const result = (await response.json()) as T[];
      const { data: trimmed, hasMore: more } = processPaginatedResult(result, params.limit);
      setHasMore(more);
      return trimmed;
    },
    {
      revalidateOnFocus: false,
    },
  );

  const loadMore = useCallback(() => {
    if (hasMore) {
      setSize((size) => size + 1);
    }
  }, [hasMore, setSize]);

  useEffect(() => {
    if (data && activePage - 1 >= data.length) {
      loadMore();
    }
  }, [activePage, data, loadMore]);

  return {
    items: (data ?? []).flat(),
    validating: isLoading,
    error,
    params,
    activePage,
    setParams,
    mutate,
    setActivePage,
    hasMore,
    loadMore,
  };
}