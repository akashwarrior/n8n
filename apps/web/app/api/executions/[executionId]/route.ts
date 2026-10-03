import { NextResponse } from "next/server";
import { prisma } from "@n8n/db";
import { withRoute } from "@/lib/api-utils";

type ExecutionIdParams = { params: Promise<{ executionId: string }> };

export async function DELETE(req: Request, { params }: ExecutionIdParams) {
  return withRoute(req, "execution", "delete", async (userId) => {
    const { executionId } = await params;

    const execution = await prisma.workflowExecutions.delete({
      where: {
        id: Number(executionId),
        project: {
          userId,
        },
      },
    });

    return NextResponse.json({
      success: true,
      id: execution.id,
    });
  });
}