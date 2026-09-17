import { NextResponse } from "next/server";
import { prisma } from "@n8n/db";

type ExecutionIdParams = { params: Promise<{ executionId: string }> };

export async function DELETE(req: Request, { params }: ExecutionIdParams) {
  try {
    const { executionId } = await params;
    const userId = req.headers.get("x-user-id") as string;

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
  } catch {
    return NextResponse.json(
      { error: "Failed to delete execution" },
      { status: 500 },
    );
  }
}
