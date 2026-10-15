import { NextResponse } from "next/server"
import { prisma, type Prisma } from "@n8n/db"
import {
  getRunProblem,
  noContentResponse,
  notFoundResponse,
  parseBody,
  withRoute,
} from "@/lib/api-server"
import { workflowGraphSchema, workflowUpdateSchema } from "@/lib/validation"

type Params = { params: Promise<{ workflowId: string }> }

export async function GET(req: Request, { params }: Params) {
  return withRoute(req, "workflow", async (userId) => {
    const { workflowId } = await params

    const workflow = await prisma.workflow.findUnique({
      where: { id: workflowId, project: { userId } },
      include: { project: { select: { id: true, name: true } } },
    })

    return workflow ? NextResponse.json(workflow) : notFoundResponse("Workflow")
  })
}

export async function PATCH(req: Request, { params }: Params) {
  return withRoute(req, "workflow", async (userId) => {
    const body = await parseBody(req, workflowUpdateSchema)
    if (!body.ok) return body.response

    const { workflowId } = await params
    const { nodes, edges, ...data } = body.data

    if (nodes !== undefined || edges !== undefined || data.isActive) {
      const existing = await prisma.workflow.findUnique({
        where: { id: workflowId, project: { userId } },
        select: { projectId: true, nodes: true, edges: true, isActive: true },
      })
      if (!existing) return notFoundResponse("Workflow")

      const next = {
        projectId: existing.projectId,
        nodes: nodes ?? existing.nodes,
        edges: edges ?? existing.edges,
      }
      const active = data.isActive ?? existing.isActive
      const problem = active
        ? await getRunProblem(next)
        : workflowGraphSchema
            .safeParse(next)
            .error?.issues.map((issue) => issue.message)
            .join(", ")
      if (problem) {
        const error =
          active && existing.isActive
            ? `${problem}. Pause this workflow to save an incomplete draft.`
            : problem
        return NextResponse.json({ error }, { status: 400 })
      }
    }

    const workflow = await prisma.workflow.update({
      where: { id: workflowId, project: { userId } },
      data: {
        ...data,
        ...(nodes !== undefined && {
          nodes: nodes as unknown as Prisma.InputJsonValue,
        }),
        ...(edges !== undefined && {
          edges: edges as unknown as Prisma.InputJsonValue,
        }),
      },
    })

    return NextResponse.json(workflow)
  })
}

export async function DELETE(req: Request, { params }: Params) {
  return withRoute(req, "workflow", async (userId) => {
    const { workflowId } = await params

    await prisma.workflow.delete({
      where: { id: workflowId, project: { userId } },
    })

    return noContentResponse()
  })
}
