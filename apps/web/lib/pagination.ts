import { z } from "zod"

const ALLOWED_SORT_FIELDS = [
  "createdAt",
  "updatedAt",
  "name",
  "startedAt",
  "durationMs",
] as const
const ALLOWED_SORT_ORDERS = ["asc", "desc"] as const

export type SortField = (typeof ALLOWED_SORT_FIELDS)[number]
export type SortOrder = (typeof ALLOWED_SORT_ORDERS)[number]

export type PaginationParams = {
  q?: string
  limit: number
  offset: number
  sort: SortField
  order: SortOrder
}

export type Page<T> = { items: T[]; hasMore: boolean }

export const PAGE_SIZE_OPTIONS = [10, 20, 30, 40, 50] as const

const paginationSchema = z.object({
  q: z.string().trim().max(50).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  offset: z.coerce.number().int().min(0).max(10_000).default(0),
  sort: z.enum(ALLOWED_SORT_FIELDS).default("createdAt"),
  order: z.enum(ALLOWED_SORT_ORDERS).default("desc"),
})

export function parsePaginationParams(searchParams: URLSearchParams) {
  return paginationSchema.safeParse(Object.fromEntries(searchParams.entries()))
}

export function toPage<T>(rows: T[], limit: number): Page<T> {
  return { items: rows.slice(0, limit), hasMore: rows.length > limit }
}
