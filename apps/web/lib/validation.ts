import { PROVIDERS } from "@n8n/actions";
import type { ProviderType } from "@n8n/actions/types";
import { z } from "zod";

const providerTypes = PROVIDERS.map((provider) => provider.type) as [
  ProviderType,
  ...ProviderType[],
];

export const nodeConfigSchema = z
  .object({
    actionId: z.string(),
  })
  .loose();

export const nodeDataSchema = z
  .object({
    label: z.string().optional(),
    description: z.string().optional(),
    provider: z.enum(providerTypes).optional(),
    config: nodeConfigSchema.optional(),
  })
  .loose();

export const nodeSchema = z
  .object({
    id: z.string(),
    type: z.string().default("action"),
    position: z.object({ x: z.number(), y: z.number() }),
    data: nodeDataSchema,
  })
  .loose();

export const edgeSchema = z
  .object({
    id: z.string(),
    source: z.string(),
    target: z.string(),
  })
  .loose();

export const workflowSchema = z.object({
  name: z.string(),
  description: z.string().optional(),
  nodes: z.array(nodeSchema),
  edges: z.array(edgeSchema),
});

export const credentialsCreateSchema = z.object({
  name: z.string().min(1).max(50),
  type: z.enum(providerTypes),
  config: z.record(z.string(), z.unknown()),
  projectId: z.string().min(1),
});

export const credentialsUpdateSchema = z.object({
  name: z.string().min(1).max(255).optional(),
  type: z.enum(providerTypes).optional(),
  config: z.record(z.string(), z.unknown()).optional(),
});

export const projectCreateSchema = z.object({
  name: z.string().min(1).max(255),
});

export const projectUpdateSchema = z.object({
  name: z.string().min(1).max(255).optional(),
});

export const workflowCreateSchema = z.object({
  name: z.string().min(1).max(255),
  nodes: z.array(nodeSchema),
  edges: z.array(edgeSchema),
  projectId: z.string().min(1),
});

export const workflowUpdateSchema = z.object({
  name: z.string().min(1).max(255).optional(),
  nodes: z.array(nodeSchema).optional(),
  edges: z.array(edgeSchema).optional(),
  isActive: z.boolean().optional(),
});

export const executionCreateSchema = z.object({
  workflowId: z.string().min(1),
  projectId: z.string().min(1),
  triggerNodeId: z.string().min(1),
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