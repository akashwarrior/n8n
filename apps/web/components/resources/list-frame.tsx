"use client"

import { useEffect, useRef, useState } from "react"
import { ChevronLeft, ChevronRight, Search } from "lucide-react"
import type { PaginatedList } from "@/hooks/use-paginated-list"
import {
  PAGE_SIZE_OPTIONS,
  type SortField,
  type SortOrder,
} from "@/lib/pagination"
import { useProjects } from "@/hooks/use-projects"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { ButtonGroup } from "@/components/ui/button-group"
import { Empty, EmptyDescription, EmptyHeader } from "@/components/ui/empty"
import { Skeleton } from "@/components/ui/skeleton"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

export type SortOption = {
  id: string
  label: string
  sort: SortField
  order: SortOrder
}

type ListState = Pick<
  PaginatedList<unknown>,
  | "items"
  | "hasMore"
  | "isLoading"
  | "error"
  | "query"
  | "setQuery"
  | "page"
  | "setPage"
>

type ListFrameProps = {
  list: ListState
  searchPlaceholder: string
  sorts: readonly SortOption[]
  filters?: React.ReactNode
  toolbar?: React.ReactNode
  empty: React.ReactNode
  children: React.ReactNode
}

const ALL = "all"

export function ListFrame({
  list,
  searchPlaceholder,
  sorts,
  filters,
  toolbar,
  empty,
  children,
}: ListFrameProps) {
  const { query, setQuery, page, setPage } = list
  const [search, setSearch] = useState(query.q ?? "")
  const applied = useRef(query.q ?? "")

  useEffect(() => {
    const q = search.trim()
    if (q === applied.current) return
    const timeout = window.setTimeout(() => {
      applied.current = q
      setQuery({ q: q || undefined })
    }, 300)
    return () => window.clearTimeout(timeout)
  }, [search, setQuery])

  // Deleting the last row of a page leaves the view past the end.
  const stranded =
    !list.isLoading && !list.error && page > 1 && list.items.length === 0
  useEffect(() => {
    if (stranded) setPage(page - 1)
  }, [page, setPage, stranded])

  const activeSort =
    sorts.find(
      (option) => option.sort === query.sort && option.order === query.order
    ) ?? sorts[0]!
  const filtered =
    Boolean(query.q) || Object.values(query.filters).some(Boolean)

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <InputGroup className="h-10 w-full sm:w-72">
          <InputGroupAddon>
            <Search />
          </InputGroupAddon>
          <InputGroupInput
            type="search"
            value={search}
            maxLength={50}
            placeholder={searchPlaceholder}
            aria-label={searchPlaceholder}
            onChange={(event) => setSearch(event.target.value)}
          />
        </InputGroup>
        {filters}
        <Select
          value={activeSort.id}
          items={sorts.map((option) => ({
            value: option.id,
            label: option.label,
          }))}
          onValueChange={(value) => {
            const picked = sorts.find((option) => option.id === value)
            if (picked) setQuery({ sort: picked.sort, order: picked.order })
          }}
        >
          <SelectTrigger className="h-10 max-w-52" aria-label="Sort by">
            <SelectValue />
          </SelectTrigger>
          <SelectContent align="end">
            {sorts.map((option) => (
              <SelectItem key={option.id} value={option.id}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {toolbar}
      <div>
        {list.error ? (
          <Alert variant="destructive">
            <AlertDescription>
              This list could not be loaded. Try again in a moment.
            </AlertDescription>
          </Alert>
        ) : list.isLoading ? (
          <div className="divide-y border-y">
            {[0, 1, 2, 3, 4].map((index) => (
              <div key={index} className="flex items-center gap-3 px-1 py-4">
                <Skeleton className="size-8 rounded-full" />
                <Skeleton className="h-4 w-48 max-w-full" />
                <Skeleton className="ml-auto h-4 w-20" />
              </div>
            ))}
          </div>
        ) : list.items.length === 0 ? (
          filtered ? (
            <Empty>
              <EmptyHeader>
                <EmptyDescription>
                  Nothing matches these filters.
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            empty
          )
        ) : (
          children
        )}
      </div>

      {(list.hasMore || page > 1 || query.limit !== 20) && (
        <div className="flex items-center justify-between gap-4 text-sm text-muted-foreground">
          <div className="flex items-center gap-2">
            <span className="hidden sm:inline">Rows per page</span>
            <Select
              value={String(query.limit)}
              onValueChange={(value) =>
                value && setQuery({ limit: Number(value) })
              }
            >
              <SelectTrigger
                size="sm"
                className="w-20"
                aria-label="Rows per page"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent side="top">
                {PAGE_SIZE_OPTIONS.map((size) => (
                  <SelectItem key={size} value={String(size)}>
                    {size}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex items-center gap-2">
            <span className="tabular-nums">Page {page}</span>
            <ButtonGroup>
              <Button
                variant="outline"
                size="icon-sm"
                aria-label="Previous page"
                disabled={page <= 1}
                onClick={() => setPage(page - 1)}
              >
                <ChevronLeft />
              </Button>
              <Button
                variant="outline"
                size="icon-sm"
                aria-label="Next page"
                disabled={!list.hasMore}
                onClick={() => setPage(page + 1)}
              >
                <ChevronRight />
              </Button>
            </ButtonGroup>
          </div>
        </div>
      )}
    </div>
  )
}

type FilterSelectProps = {
  label: string
  value: string | undefined
  options: { value: string; label: string }[]
  allLabel: string
  onChange: (value: string | undefined) => void
}

export function FilterSelect({
  label,
  value,
  options,
  allLabel,
  onChange,
}: FilterSelectProps) {
  return (
    <Select
      value={value ?? ALL}
      items={[{ value: ALL, label: allLabel }, ...options]}
      onValueChange={(next) =>
        onChange(!next || next === ALL ? undefined : next)
      }
    >
      <SelectTrigger className="h-10 max-w-52" aria-label={label}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={ALL}>{allLabel}</SelectItem>
        {options.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

export function ProjectFilter({
  list,
}: {
  list: Pick<ListState, "query" | "setQuery">
}) {
  const { projects } = useProjects()
  if (projects.length < 2) return null
  return (
    <FilterSelect
      label="Project"
      allLabel="All projects"
      value={list.query.filters.projectId}
      options={projects.map((project) => ({
        value: project.id,
        label: project.name,
      }))}
      onChange={(projectId) => list.setQuery({ filters: { projectId } })}
    />
  )
}
