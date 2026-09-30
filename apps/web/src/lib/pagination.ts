import { z } from "zod";

export const ALLOWED_ORDER_FIELDS = [
  "createdAt",
  "updatedAt",
  "name",
  "startedAt",
] as const;
export const ALLOWED_ORDER_BY = ["asc", "desc"] as const;

export type OrderByField = (typeof ALLOWED_ORDER_FIELDS)[number];

export type PaginatedParams = {
  query?: string;
  limit: number;
  skip: number;
  orderBy: "asc" | "desc";
  orderByField: OrderByField;
};

export const PAGE_SIZE_OPTIONS = [10, 20, 30, 40, 50] as const;

export const defaultParams: Readonly<PaginatedParams> = {
  query: undefined,
  skip: 0,
  limit: PAGE_SIZE_OPTIONS[0],
  orderBy: "desc",
  orderByField: "createdAt",
};

export const buildPaginatedParams = (
  overrides?: Partial<PaginatedParams>,
): PaginatedParams => ({
  ...defaultParams,
  ...overrides,
});

const serializeParams = (
  params: Record<string, string | number | undefined>,
) => {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") {
      search.set(key, String(value));
    }
  });
  return search;
};

export const keyBuilder = (
  index: number,
  endpoint: string,
  params: PaginatedParams = defaultParams,
  extraParams?: Record<string, string>,
) => {
  const mergedParams = buildPaginatedParams(params);
  const skip = index * mergedParams.limit;
  const search = serializeParams({
    ...mergedParams,
    ...extraParams,
    limit: mergedParams.limit + 1, // +1 to check if next page is available
    skip,
  });
  return `${endpoint}?${search.toString()}`;
};

export function getSafeOrderByField(
  field: string | undefined,
  defaultField: OrderByField = "createdAt",
): OrderByField {
  if (field && ALLOWED_ORDER_FIELDS.includes(field as OrderByField)) {
    return field as OrderByField;
  }
  return defaultField;
}

export function getSafeOrderBy(order: string | undefined): "asc" | "desc" {
  if (order && ALLOWED_ORDER_BY.includes(order as "asc" | "desc")) {
    return order as "asc" | "desc";
  }
  return "desc";
}

export const paginationSchema = z.object({
  query: z.string().max(50).optional(),
  limit: z.coerce.number().min(1).max(100).default(10),
  skip: z.coerce.number().min(0).max(10000).default(0),
  orderBy: z.enum(ALLOWED_ORDER_BY).default("desc"),
  orderByField: z.enum(ALLOWED_ORDER_FIELDS).default("createdAt"),
});

export function parsePaginationParams(searchParams: URLSearchParams) {
  return paginationSchema.safeParse(Object.fromEntries(searchParams.entries()));
}

export function processPaginatedResult<T>(
  result: T[],
  limit: number,
): { data: T[]; hasMore: boolean } {
  if (result.length === limit + 1) {
    return { data: result.slice(0, -1), hasMore: true };
  }
  return { data: result, hasMore: false };
}