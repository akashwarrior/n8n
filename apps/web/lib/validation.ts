import {
  ACTION_PROVIDERS,
  CREDENTIAL_PROVIDERS,
  PROVIDER_IDS,
  type ProviderId,
} from "@n8n/actions"
import { z } from "zod"

const actionProviderIds = ACTION_PROVIDERS.map((provider) => provider.id) as [
  ProviderId,
  ...ProviderId[],
]

const credentialProviderIds = CREDENTIAL_PROVIDERS.map(
  (provider) => provider.id
) as [ProviderId, ...ProviderId[]]

const nodeConfigSchema = z
  .object({
    actionId: z.string().trim().max(100).optional(),
  })
  .loose()

const nodeDataSchema = z.object({
  label: z.string().trim().max(100).optional(),
  description: z.string().trim().max(500).optional(),
  provider: z.enum(actionProviderIds).optional(),
  config: nodeConfigSchema.optional(),
  enabled: z.boolean().optional(),
})

const nodeSchema = z.object({
  id: z.string().trim().min(1).max(100),
  type: z.string().trim().min(1).max(50).default("action"),
  position: z.object({ x: z.number(), y: z.number() }),
  data: nodeDataSchema,
})

const edgeSchema = z.object({
  id: z.string().trim().min(1).max(100),
  source: z.string().trim().min(1).max(100),
  target: z.string().trim().min(1).max(100),
  sourceHandle: z.string().trim().max(100).nullable().optional(),
  targetHandle: z.string().trim().max(100).nullable().optional(),
})

const credentialConfigSchema = z
  .record(z.string().max(64), z.string().max(4000))
  .refine((config) => Object.keys(config).length <= 20, {
    message: "Too many credential fields",
  })

const workflowNodesSchema = z.array(nodeSchema).max(200)
const workflowEdgesSchema = z.array(edgeSchema).max(400)
const nameSchema = z.string().trim().min(1).max(255)

function validateWorkflowGraph(
  data: {
    nodes: z.infer<typeof workflowNodesSchema>
    edges: z.infer<typeof workflowEdgesSchema>
  },
  ctx: z.RefinementCtx
) {
  const nodeIds = new Set<string>()
  const triggerIds = new Set<string>()
  for (const [index, node] of data.nodes.entries()) {
    if (nodeIds.has(node.id)) {
      ctx.addIssue({
        code: "custom",
        path: ["nodes", index, "id"],
        message: `Duplicate node id "${node.id}"`,
      })
    }
    nodeIds.add(node.id)
    if (node.data.provider === PROVIDER_IDS.TRIGGER) {
      if (triggerIds.size >= 1) {
        ctx.addIssue({
          code: "custom",
          path: ["nodes", index, "data", "provider"],
          message: "A workflow can only have one trigger step",
        })
      }
      triggerIds.add(node.id)
    }
  }

  const edgeIds = new Set<string>()
  const indegree = new Map(Array.from(nodeIds, (id) => [id, 0]))
  const targets = new Map<string, string[]>()

  for (const [index, edge] of data.edges.entries()) {
    if (edgeIds.has(edge.id)) {
      ctx.addIssue({
        code: "custom",
        path: ["edges", index, "id"],
        message: `Duplicate edge id "${edge.id}"`,
      })
    }
    edgeIds.add(edge.id)

    if (!nodeIds.has(edge.source)) {
      ctx.addIssue({
        code: "custom",
        path: ["edges", index, "source"],
        message: `Unknown source node "${edge.source}"`,
      })
    }
    if (!nodeIds.has(edge.target)) {
      ctx.addIssue({
        code: "custom",
        path: ["edges", index, "target"],
        message: `Unknown target node "${edge.target}"`,
      })
    }
    if (triggerIds.has(edge.target)) {
      ctx.addIssue({
        code: "custom",
        path: ["edges", index, "target"],
        message: "Steps cannot connect into a trigger",
      })
    }
    if (edge.source === edge.target) {
      ctx.addIssue({
        code: "custom",
        path: ["edges", index],
        message: "A node cannot connect to itself",
      })
    }

    if (
      edge.source !== edge.target &&
      nodeIds.has(edge.source) &&
      nodeIds.has(edge.target)
    ) {
      targets.set(edge.source, [
        ...(targets.get(edge.source) ?? []),
        edge.target,
      ])
      indegree.set(edge.target, (indegree.get(edge.target) ?? 0) + 1)
    }
  }

  const queue = Array.from(indegree)
    .filter(([, count]) => count === 0)
    .map(([id]) => id)
  let visited = 0

  while (queue.length > 0) {
    const nodeId = queue.shift()!
    visited++
    for (const target of targets.get(nodeId) ?? []) {
      const remaining = (indegree.get(target) ?? 0) - 1
      indegree.set(target, remaining)
      if (remaining === 0) queue.push(target)
    }
  }

  if (visited !== nodeIds.size) {
    ctx.addIssue({
      code: "custom",
      path: ["edges"],
      message: "Workflow connections must not contain a cycle",
    })
  }
}

export const workflowGraphSchema = z
  .object({
    nodes: workflowNodesSchema,
    edges: workflowEdgesSchema,
  })
  .superRefine(validateWorkflowGraph)

const draftNodeSchema = z.object({
  id: z.string().trim().min(1).max(100),
  type: z.string().trim().nullish(),
  position: z
    .object({
      x: z.number(),
      y: z.number(),
    })
    .nullish(),
  data: z
    .object({
      label: z.string().nullish(),
      description: z.string().nullish(),
      provider: z.enum(actionProviderIds).nullish(),
      config: z.record(z.string(), z.unknown()).nullish(),
      enabled: z.boolean().nullish(),
    })
    .nullish(),
})

const draftEdgeSchema = z.object({
  id: z.string().trim().nullish(),
  source: z.string().trim().min(1).max(100),
  target: z.string().trim().min(1).max(100),
  sourceHandle: z.string().trim().nullish(),
  targetHandle: z.string().trim().nullish(),
  type: z.string().trim().nullish(),
})

const workflowPatchOpSchema = z.object({
  op: z.enum(["updateNode", "addNode", "removeNode", "addEdge", "removeEdge"]),
  id: z.string().nullish(),
  label: z.string().nullish(),
  description: z.string().nullish(),
  enabled: z.boolean().nullish(),
  provider: z.enum(actionProviderIds).nullish(),
  config: z.record(z.string(), z.unknown()).nullish(),
  afterNodeId: z.string().nullish(),
  beforeNodeId: z.string().nullish(),
  source: z.string().nullish(),
  target: z.string().nullish(),
  sourceHandle: z.string().nullish(),
  reconnect: z.boolean().nullish(),
})

export const workflowDraftSchema = z.object({
  summary: z.string().nullish(),
  mode: z.enum(["patch", "replace"]),
  ops: z.array(workflowPatchOpSchema).max(100).nullish(),
  nodes: z.array(draftNodeSchema).max(200).nullish(),
  edges: z.array(draftEdgeSchema).max(400).nullish(),
})

export const workflowCreateSchema = z
  .object({
    name: nameSchema,
    nodes: workflowNodesSchema,
    edges: workflowEdgesSchema,
    projectId: z.string().trim().min(1).max(100),
  })
  .superRefine(validateWorkflowGraph)

export const workflowUpdateSchema = z
  .object({
    name: nameSchema.optional(),
    nodes: workflowNodesSchema.optional(),
    edges: workflowEdgesSchema.optional(),
    isActive: z.boolean().optional(),
    starred: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field is required",
  })

export const credentialCreateSchema = z.object({
  name: z.string().trim().min(1).max(50),
  provider: z.enum(credentialProviderIds),
  config: credentialConfigSchema,
  projectId: z.string().trim().min(1).max(100),
})

export const credentialUpdateSchema = z
  .object({
    name: z.string().trim().min(1).max(50).optional(),
    config: credentialConfigSchema.optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field is required",
  })

export const projectCreateSchema = z.object({
  name: nameSchema,
})

export const projectUpdateSchema = z
  .object({
    name: nameSchema.optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field is required",
  })

export const executionCreateSchema = z.object({
  workflowId: z.string().trim().min(1).max(100),
})
