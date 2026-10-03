import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { prisma } from "@n8n/db";
import { PROVIDER_TYPES } from "@n8n/actions";
import type { WorkflowNode } from "@n8n/actions/types";
import {
  ExecutionQueueError,
  createExecutionWithNodes,
  enqueueExecution,
} from "@/lib/execution-queue";
import { executionCreateSchema, parseBody } from "@/lib/validation";
import { withListRoute, withRoute } from "@/lib/api-utils";

export async function GET(req: NextRequest) {
  return withListRoute(req, "execution", async ({ userId, params }) => {
    const { query, limit, skip } = params;
    const projectId = req.nextUrl.searchParams.get("projectId");
    const workflowId = req.nextUrl.searchParams.get("workflowId");

    const executions = await prisma.workflowExecutions.findMany({
      where: {
        ...(query && {
          workflow: { name: { contains: query, mode: "insensitive" } },
        }),
        ...(projectId && { projectId }),
        ...(workflowId && { workflowId }),
        project: { userId },
      },
      include: {
        workflow: { select: { name: true } },
        nodeExecutions: true,
      },
      orderBy: { startedAt: "desc" },
      skip,
      take: limit,
    });

    return NextResponse.json(executions);
  });
}

export async function POST(req: NextRequest) {
  const parsed = await parseBody(req, executionCreateSchema);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  return withRoute(req, "execution", "create", async (userId) => {
    try {
      const { projectId, workflowId, triggerNodeId } = parsed.data;

      const workflow = await prisma.workflows.findFirst({
        where: {
          id: workflowId,
          projectId,
          project: { userId },
        },
      });

      if (!workflow) {
        return NextResponse.json(
          { error: "Workflow not found" },
          { status: 404 },
        );
      }

      const nodes = (workflow.nodes as WorkflowNode[]) || [];
      const triggerNode = nodes.find((n) => n.id === triggerNodeId);
      if (!triggerNode || triggerNode.data?.provider !== PROVIDER_TYPES.TRIGGERS) {
        return NextResponse.json(
          { error: "Invalid trigger node" },
          { status: 400 },
        );
      }

      const execution = await createExecutionWithNodes({
        workflowId,
        projectId,
        nodes,
      });

      await enqueueExecution({
        executionId: execution.id,
        triggerNodeId,
      });

      return NextResponse.json(execution);
    } catch (error) {
      if (error instanceof ExecutionQueueError) {
        return NextResponse.json({ error: error.message }, { status: 500 });
      }
      throw error;
    }
  });
}

export async function DELETE(req: NextRequest) {
  const searchParams = req.nextUrl.searchParams;
  const projectId = searchParams.get("projectId");
  const workflowId = searchParams.get("workflowId");

  if (!workflowId && !projectId) {
    return NextResponse.json(
      { error: "Project or workflow id is required" },
      { status: 400 },
    );
  }

  return withRoute(req, "execution", "delete", async (userId) => {
    const executions = await prisma.workflowExecutions.deleteMany({
      where: {
        ...(projectId && { projectId }),
        ...(workflowId && { workflowId }),
        project: { userId },
      },
    });

    return NextResponse.json({
      success: true,
      deletedCount: executions.count,
    });
  });
}