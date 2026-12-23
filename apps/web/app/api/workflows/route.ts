import type { NextRequest } from "next/server"
import { NextResponse } from "next/server"
import { prisma, type Prisma } from "@n8n/db"
import { PROVIDER_IDS, getActionId, type WorkflowNode } from "@n8n/actions"
import {
  createdResponse,
  getPaginationOrderBy,
  notFoundResponse,
  parseBody,
  withListRoute,
  withRoute,
} from "@/lib/api-server"
import { toPage } from "@/lib/pagination"
import { workflowCreateSchema } from "@/lib/validation"

export async function GET(req: NextRequest) {
  return withListRoute(req, "workflow", async ({ userId, params }) => {
    const { q, limit, offset } = params
    const projectId = req.nextUrl.searchParams.get("projectId")
    const state = req.nextUrl.searchParams.get("state")
    const starred = req.nextUrl.searchParams.get("starred") === "true"

    const workflows = await prisma.workflow.findMany({
      where: {
        ...(q && { name: { contains: q, mode: "insensitive" } }),
        ...(projectId && { projectId }),
        ...(state === "active" || state === "paused"
          ? { isActive: state === "active" }
          : {}),
        ...(starred && { starred }),
        project: { userId },
      },
      select: {
        id: true,
        name: true,
        nodes: true,
        isActive: true,
        starred: true,
        createdAt: true,
        updatedAt: true,
        projectId: true,
        project: { select: { id: true, name: true } },
        executions: {
          select: { id: true, status: true, startedAt: true },
          orderBy: [{ startedAt: "desc" }, { id: "desc" }],
          take: 1,
        },
      },
      skip: offset,
      take: limit + 1,
      orderBy: getPaginationOrderBy(params),
    })

    return NextResponse.json(
      toPage(
        workflows.map(({ executions, nodes, ...workflow }) => ({
          ...workflow,
          // Step icons for the card, trigger first, in canvas order.
          steps: (nodes as unknown as WorkflowNode[])
            .toSorted(
              (a, b) =>
                Number(b.data?.provider === PROVIDER_IDS.TRIGGER) -
                  Number(a.data?.provider === PROVIDER_IDS.TRIGGER) ||
                (a.position?.x ?? 0) - (b.position?.x ?? 0)
            )
            .map((node) => ({
              provider: node.data?.provider,
              actionId: getActionId(node.data),
            })),
          lastExecution: executions[0] ?? null,
        })),
        limit
      )
    )
  })
}

export async function POST(req: NextRequest) {
  return withRoute(req, "workflow", async (userId) => {
    const body = await parseBody(req, workflowCreateSchema)
    if (!body.ok) return body.response

    const { projectId, nodes, edges, ...data } = body.data
    const project = await prisma.project.findFirst({
      where: { id: projectId, userId },
      select: { id: true },
    })
    if (!project) return notFoundResponse("Project")

    const workflow = await prisma.workflow.create({
      data: {
        ...data,
        nodes: nodes as unknown as Prisma.InputJsonValue,
        edges: edges as unknown as Prisma.InputJsonValue,
        projectId: project.id,
      },
    })

    return createdResponse(workflow, `/api/workflows/${workflow.id}`)
  })
}
