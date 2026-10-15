import { NextRequest, NextResponse } from "next/server"
import { prisma, type Prisma } from "@n8n/db"
import { getNodeDisplayName, getWorkflowProblems } from "@n8n/actions"
import type { z } from "zod"
import { auth } from "./auth"
import { parsePaginationParams, type PaginationParams } from "./pagination"
import { workflowGraphSchema } from "./validation"

export function notFoundResponse(resource: string) {
  return NextResponse.json({ error: `${resource} not found` }, { status: 404 })
}

export function createdResponse(data: unknown, location: string) {
  return NextResponse.json(data, {
    status: 201,
    headers: { Location: location },
  })
}

export function noContentResponse() {
  return new NextResponse(null, { status: 204 })
}

const VERBS: Record<string, string> = {
  GET: "load",
  POST: "create",
  PATCH: "update",
  DELETE: "delete",
}

// Authenticates the request and turns unexpected errors into JSON responses.
export async function withRoute(
  req: Request,
  resource: string,
  handler: (userId: string) => Promise<Response> | Response
): Promise<Response> {
  try {
    const session = await auth.api.getSession({ headers: req.headers })
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }
    return await handler(session.user.id)
  } catch (error) {
    // Prisma "record not found", e.g. updating a row owned by another user.
    if ((error as { code?: unknown } | null)?.code === "P2025") {
      return notFoundResponse(resource[0]!.toUpperCase() + resource.slice(1))
    }
    const message = `Failed to ${VERBS[req.method] ?? "process"} ${resource}`
    console.error(`${message}:`, error)
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export function withListRoute(
  req: NextRequest,
  resource: string,
  handler: (ctx: {
    userId: string
    params: PaginationParams
  }) => Promise<Response>
): Promise<Response> {
  return withRoute(req, resource, (userId) => {
    const pagination = parsePaginationParams(req.nextUrl.searchParams)
    if (!pagination.success) {
      return NextResponse.json(
        { error: "Invalid pagination parameters" },
        { status: 400 }
      )
    }
    return handler({ userId, params: pagination.data })
  })
}

// Stable ordering keeps rows with identical names or timestamps on one page.
export function getPaginationOrderBy({ sort, order }: PaginationParams) {
  const field = sort === "name" || sort === "updatedAt" ? sort : "createdAt"
  return [{ [field]: order }, { id: order }]
}

export const safeCredentialSelect = {
  id: true,
  name: true,
  provider: true,
  projectId: true,
  createdAt: true,
  updatedAt: true,
  project: {
    select: {
      id: true,
      name: true,
    },
  },
} satisfies Prisma.CredentialSelect

export async function parseBody<T>(
  req: Request,
  schema: z.ZodSchema<T>
): Promise<{ ok: true; data: T } | { ok: false; response: NextResponse }> {
  let json: unknown
  try {
    json = await req.json()
  } catch {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Invalid JSON body" },
        { status: 400 }
      ),
    }
  }

  const result = schema.safeParse(json)
  if (!result.success) {
    const message = result.error.issues
      .map((issue) => {
        const path = issue.path.join(".")
        return path ? `${path}: ${issue.message}` : issue.message
      })
      .join(", ")
    return {
      ok: false,
      response: NextResponse.json({ error: message }, { status: 400 }),
    }
  }

  return { ok: true, data: result.data }
}

// The first reason a stored workflow cannot be run or activated, or null.
export async function getRunProblem(workflow: {
  projectId: string
  nodes: unknown
  edges: unknown
}): Promise<string | null> {
  const graph = workflowGraphSchema.safeParse(workflow)
  if (!graph.success) {
    return graph.error.issues.map((issue) => issue.message).join(", ")
  }
  const { nodes, edges } = graph.data
  const credentials = await prisma.credential.findMany({
    where: { projectId: workflow.projectId },
    select: { id: true, provider: true },
  })
  const { workflowError, nodeProblems } = getWorkflowProblems(
    nodes,
    edges,
    new Map(
      credentials.map((credential) => [credential.id, credential.provider])
    )
  )
  if (workflowError) return workflowError
  const [nodeId, problem] = nodeProblems.entries().next().value ?? []
  if (!nodeId) return null
  const node = nodes.find((item) => item.id === nodeId)
  return `Step "${getNodeDisplayName(node?.data) || nodeId}": ${problem}`
}
