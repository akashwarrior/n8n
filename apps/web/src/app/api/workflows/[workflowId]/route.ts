import { workflowUpdateSchema, parseBody } from "@/lib/pagination";
import { NextResponse } from "next/server";
import { prisma } from "@n8n/db";

type WorkflowIdParams = { params: Promise<{ workflowId: string }> };

export async function GET(req: Request, { params }: WorkflowIdParams) {
  try {
    const { workflowId } = await params;
    const userId = req.headers.get("x-user-id") as string;

    const workflow = await prisma.workflows.findUnique({
      where: {
        id: workflowId,
        project: {
          userId,
        },
      },
    });

    if (!workflow) {
      return NextResponse.json(
        { error: "Workflow not found" },
        { status: 404 },
      );
    }

    return NextResponse.json(workflow);
  } catch {
    return NextResponse.json(
      { error: "Failed to get workflow" },
      { status: 500 },
    );
  }
}

export async function PATCH(req: Request, { params }: WorkflowIdParams) {
  try {
    const { workflowId } = await params;
    const parsed = await parseBody(req, workflowUpdateSchema);

    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error }, { status: 400 });
    }

    const userId = req.headers.get("x-user-id") as string;

    const workflow = await prisma.workflows.update({
      where: {
        id: workflowId,
        project: {
          userId,
        },
      },
      data: { ...parsed.data, nodes: parsed.data.nodes as any },
    });

    return NextResponse.json(workflow);
  } catch {
    return NextResponse.json(
      { error: "Failed to update workflow" },
      { status: 500 },
    );
  }
}

export async function DELETE(req: Request, { params }: WorkflowIdParams) {
  try {
    const { workflowId } = await params;
    const userId = req.headers.get("x-user-id") as string;

    await prisma.workflows.delete({
      where: {
        id: workflowId,
        project: {
          userId,
        },
      },
    });

    return NextResponse.json({ message: "Workflow deleted successfully" });
  } catch {
    return NextResponse.json(
      { error: "Failed to delete workflow" },
      { status: 500 },
    );
  }
}
