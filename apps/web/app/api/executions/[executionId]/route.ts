import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@n8n/db"
import {
  noContentResponse,
  notFoundResponse,
  withRoute,
} from "@/lib/api-server"
import { parseExecutionId } from "@/lib/executions"

type Params = { params: Promise<{ executionId: string }> }

const invalidIdResponse = () =>
  NextResponse.json({ error: "Invalid execution id" }, { status: 400 })

export async function GET(req: NextRequest, { params }: Params) {
  return withRoute(req, "execution", async (userId) => {
    const id = parseExecutionId((await params).executionId)
    if (id === null) return invalidIdResponse()

    const workflowId = req.nextUrl.searchParams.get("workflowId")
    const execution = await prisma.execution.findUnique({
      where: { id, project: { userId }, ...(workflowId && { workflowId }) },
      include: {
        workflow: { select: { name: true } },
        steps: { orderBy: { id: "asc" } },
      },
    })

    return execution
      ? NextResponse.json(execution)
      : notFoundResponse("Execution")
  })
}

export async function DELETE(req: Request, { params }: Params) {
  return withRoute(req, "execution", async (userId) => {
    const id = parseExecutionId((await params).executionId)
    if (id === null) return invalidIdResponse()

    const deleted = await prisma.execution.deleteMany({
      where: {
        id,
        project: { userId },
        status: { notIn: ["PENDING", "RUNNING"] },
      },
    })

    if (deleted.count > 0) return noContentResponse()

    const existing = await prisma.execution.findUnique({
      where: { id, project: { userId } },
      select: { id: true },
    })
    if (!existing) return notFoundResponse("Execution")

    return NextResponse.json(
      { error: "An active execution cannot be deleted" },
      { status: 409 }
    )
  })
}
