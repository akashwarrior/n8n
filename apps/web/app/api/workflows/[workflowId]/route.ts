import { workflowUpdateSchema, parseBody } from "@/lib/validation";
import { NextResponse } from "next/server";
import { prisma, type Prisma } from "@n8n/db";
import { withRoute } from "@/lib/api-utils";

type WorkflowIdParams = { params: Promise<{ workflowId: string }> };

export async function PATCH(req: Request, { params }: WorkflowIdParams) {
  const parsed = await parseBody(req, workflowUpdateSchema);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  return withRoute(req, "workflow", "update", async (userId) => {
    const { workflowId } = await params;
    const { nodes, edges, ...data } = parsed.data;

    const workflow = await prisma.workflows.update({
      where: {
        id: workflowId,
        project: {
          userId,
        },
      },
      data: {
        ...data,
        ...(nodes && { nodes: nodes as unknown as Prisma.InputJsonValue }),
        ...(edges && { edges: edges as unknown as Prisma.InputJsonValue }),
      },
    });

    return NextResponse.json(workflow);
  });
}

export async function DELETE(req: Request, { params }: WorkflowIdParams) {
  return withRoute(req, "workflow", "delete", async (userId) => {
    const { workflowId } = await params;

    await prisma.workflows.delete({
      where: {
        id: workflowId,
        project: {
          userId,
        },
      },
    });

    return NextResponse.json({ message: "Workflow deleted successfully" });
  });
}