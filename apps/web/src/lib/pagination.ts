import { ProviderType } from "@n8n/actions/types";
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

export const defaultParams: Readonly<PaginatedParams> = {
  query: undefined,
  skip: 0,
  limit: 10,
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

const positionSchema = z.object({ x: z.number(), y: z.number() });

const nodeDataSchema = z.object({
  label: z.string().optional(),
  provider: z.string().optional(),
  config: z.record(z.string(), z.unknown()).optional(),
});

const workflowNodeSchema = z.object({
  id: z.string(),
  type: z.string(),
  position: positionSchema,
  data: nodeDataSchema,
});

const workflowEdgeSchema = z.object({
  id: z.string(),
  source: z.string(),
  target: z.string(),
});

export const credentialsCreateSchema = z.object({
  name: z.string().min(1).max(50),
  type: z.string() as z.ZodType<ProviderType>,
  config: z.record(z.string(), z.unknown()),
  projectId: z.string().min(1),
});

export const credentialsUpdateSchema = z.object({
  name: z.string().min(1).max(255).optional(),
  type: z.string().optional() as z.ZodType<ProviderType | undefined>,
  config: z.record(z.string(), z.unknown()).optional(),
});

export const projectCreateSchema = z.object({
  name: z.string().min(1).max(255),
  description: z.string().max(1000).optional(),
});

export const projectUpdateSchema = z.object({
  name: z.string().min(1).max(255).optional(),
  description: z.string().max(1000).optional(),
});

export const workflowCreateSchema = z.object({
  name: z.string().min(1).max(255),
  description: z.string().max(1000).optional(),
  nodes: z.array(workflowNodeSchema),
  edges: z.array(workflowEdgeSchema),
  projectId: z.string().min(1),
});

export const workflowUpdateSchema = z.object({
  name: z.string().min(1).max(255).optional(),
  description: z.string().max(1000).optional(),
  nodes: z.array(workflowNodeSchema).optional(),
  edges: z.array(workflowEdgeSchema).optional(),
  active: z.boolean().optional(),
});

export const executionCreateSchema = z.object({
  projectId: z.string().min(1),
  nodes: z.array(workflowNodeSchema),
});

export async function parseBody<T>(
  req: Request,
  schema: z.ZodSchema<T>,
): Promise<{ success: true; data: T } | { success: false; error: string }> {
  try {
    const json = await req.json();
    const result = schema.safeParse(json);
    if (!result.success) {
      const issues = result.error.issues
        .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
        .join(", ");
      return { success: false, error: issues };
    }
    return { success: true, data: result.data };
  } catch {
    return { success: false, error: "Invalid JSON body" };
  }
}
