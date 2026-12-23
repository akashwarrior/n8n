import type { NextRequest } from "next/server"
import { NextResponse } from "next/server"
import { ExecutionStatus, prisma } from "@n8n/db"
import {
  getRunProblem,
  notFoundResponse,
  parseBody,
  withListRoute,
  withRoute,
} from "@/lib/api-server"
import {
  ExecutionQueueError,
  createExecution,
  enqueueExecution,
} from "@/lib/execution-queue"
import { toPage } from "@/lib/pagination"
import { executionCreateSchema } from "@/lib/validation"

export async function GET(req: NextRequest) {
  return withListRoute(req, "execution", async ({ userId, params }) => {
    const { q, limit, offset, sort, order } = params
    const projectId = req.nextUrl.searchParams.get("projectId")
    const workflowId = req.nextUrl.searchParams.get("workflowId")
    const statusParam = req.nextUrl.searchParams.get("status")
    const status = Object.values(ExecutionStatus).find(
      (value) => value === statusParam
    )
    if (statusParam && !status) {
      return NextResponse.json(
        { error: "Invalid execution status" },
        { status: 400 }
      )
    }
    const orderBy =
      sort === "name"
        ? { workflow: { name: order } }
        : sort === "updatedAt"
          ? { completedAt: order }
          : sort === "durationMs"
            ? { durationMs: { sort: order, nulls: "last" as const } }
            : { startedAt: order }

    const executions = await prisma.execution.findMany({
      where: {
        ...(q && {
          workflow: { name: { contains: q, mode: "insensitive" } },
        }),
        ...(projectId && { projectId }),
        ...(workflowId && { workflowId }),
        ...(status && { status }),
        project: { userId },
      },
      include: {
        workflow: { select: { name: true } },
        project: { select: { name: true } },
      },
      orderBy: [orderBy, { id: order }],
      skip: offset,
      take: limit + 1,
    })

    return NextResponse.json(toPage(executions, limit))
  })
}

export async function POST(req: NextRequest) {
  return withRoute(req, "execution", async (userId) => {
    const body = await parseBody(req, executionCreateSchema)
    if (!body.ok) return body.response

    const workflow = await prisma.workflow.findFirst({
      where: { id: body.data.workflowId, project: { userId } },
    })
    if (!workflow) return notFoundResponse("Workflow")

    const problem = await getRunProblem(workflow)
    if (problem) return NextResponse.json({ error: problem }, { status: 400 })

    try {
      const execution = await createExecution(workflow)
      await enqueueExecution({ executionId: execution.id })
      return NextResponse.json(execution, {
        status: 202,
        headers: { Location: `/api/executions/${execution.id}` },
      })
    } catch (error) {
      if (error instanceof ExecutionQueueError) {
        return NextResponse.json({ error: error.message }, { status: 503 })
      }
      throw error
    }
  })
}
