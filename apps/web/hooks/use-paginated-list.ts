"use client"

import { useCallback, useState } from "react"
import useSWR from "swr"
import { fetcher } from "@/lib/api-client"
import {
  PAGE_SIZE_OPTIONS,
  type Page,
  type PaginationParams,
} from "@/lib/pagination"

type Filters = Record<string, string | undefined>

type ListQuery = Omit<PaginationParams, "offset"> & {
  filters: Filters
}

type UsePaginatedListOptions<T> = {
  refreshInterval?: (page?: Page<T>) => number
  endpoint: string
  /** Params that are always sent, e.g. the project a page is scoped to. */
  scope?: Record<string, string>
  initial?: Partial<ListQuery>
}

export function listKey(
  endpoint: string,
  { filters, ...query }: ListQuery,
  page: number,
  scope?: Record<string, string>
) {
  const search = new URLSearchParams(scope)
  for (const [key, value] of Object.entries({
    ...filters,
    ...query,
    offset: (page - 1) * query.limit,
  })) {
    if (value !== undefined && String(value) !== "") {
      search.set(key, String(value))
    }
  }
  return `${endpoint}?${search}`
}

export function usePaginatedList<T>({
  endpoint,
  scope,
  initial,
  refreshInterval,
}: UsePaginatedListOptions<T>) {
  const [page, setPage] = useState(1)
  const [query, setQueryState] = useState<ListQuery>({
    limit: PAGE_SIZE_OPTIONS[1],
    sort: "createdAt",
    order: "desc",
    ...initial,
    filters: initial?.filters ?? {},
  })

  const { data, error, isLoading, mutate } = useSWR<Page<T>>(
    listKey(endpoint, query, page, scope),
    fetcher,
    { keepPreviousData: true, revalidateOnFocus: false, refreshInterval }
  )

  // Any change to the query starts again from the first page.
  const setQuery = useCallback((patch: Partial<ListQuery>) => {
    setPage(1)
    setQueryState((current) => ({
      ...current,
      ...patch,
      filters: { ...current.filters, ...patch.filters },
    }))
  }, [])

  return {
    items: data?.items ?? [],
    hasMore: data?.hasMore ?? false,
    isLoading: isLoading && !data,
    error,
    query,
    setQuery,
    page,
    setPage,
    mutate,
  }
}

export type PaginatedList<T> = ReturnType<typeof usePaginatedList<T>>
