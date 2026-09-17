import { NextResponse } from "next/server";
import { prisma } from "@n8n/db";
import { executionCreateSchema, parseBody } from "@/lib/pagination";

type WorkflowIdParams = { params: Promise<{ workflowId: string }> };

export async function GET(req: Request, { params }: WorkflowIdParams) {
  try {
    const { workflowId } = await params;
    const userId = req.headers.get("x-user-id") as string;

    const executions = await prisma.workflowExecutions.findMany({
      where: {
        workflowId,
        project: {
          userId,
        },
      },
      include: {
        nodeExecutions: true,
      },
      orderBy: { startedAt: "desc" },
      take: 50,
    });

    return NextResponse.json(executions);
  } catch {
    return NextResponse.json(
      { error: "Failed to get executions" },
      { status: 500 },
    );
  }
}

export async function POST(req: Request, { params }: WorkflowIdParams) {
  try {
    const { workflowId } = await params;
    const userId = req.headers.get("x-user-id") as string;

    const parsed = await parseBody(req, executionCreateSchema);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error }, { status: 400 });
    }

    const { projectId, nodes } = parsed.data;

    const project = await prisma.projects.findUnique({
      where: { id: projectId },
    });

    if (!project || project.userId !== userId) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }

    const execution = await prisma.workflowExecutions.create({
      data: {
        workflowId,
        projectId,
        nodeExecutions: {
          createMany: {
            data: nodes.map((node) => ({
              nodeId: node.id,
              actionId: (node.data.config?.actionId as string) || "",
              nodeType: node.data.provider || "",
              nodeName: node.data.label || "",
            })),
          },
        },
      },
    });

    // TOOD: push to queue
    return NextResponse.json(execution);
  } catch (error) {
    console.error("Failed to create execution:", error);
    return NextResponse.json(
      { error: "Failed to create execution" },
      { status: 500 },
    );
  }
}

export async function DELETE(req: Request, { params }: WorkflowIdParams) {
  try {
    const { workflowId } = await params;
    const userId = req.headers.get("x-user-id") as string;

    const executions = await prisma.workflowExecutions.deleteMany({
      where: {
        workflowId,
        project: {
          userId,
        },
      },
    });

    return NextResponse.json({
      success: true,
      deletedCount: executions.count,
    });
  } catch (error) {
    console.error("Failed to delete executions:", error);
    return NextResponse.json(
      { error: "Failed to delete executions" },
      { status: 500 },
    );
  }
}
