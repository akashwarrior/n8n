import { projectUpdateSchema, parseBody } from "@/lib/pagination";
import { NextResponse } from "next/server";
import { prisma } from "@n8n/db";

type ProjectIdParam = { params: Promise<{ projectId: string }> };

export async function PATCH(req: Request, { params }: ProjectIdParam) {
  try {
    const { projectId } = await params;
    const parsed = await parseBody(req, projectUpdateSchema);

    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error }, { status: 400 });
    }

    const userId = req.headers.get("x-user-id") as string;

    const project = await prisma.projects.update({
      where: {
        id: projectId,
        userId: userId,
      },
      data: parsed.data,
    });

    return NextResponse.json(project);
  } catch {
    return NextResponse.json(
      { error: "Failed to update project" },
      { status: 500 },
    );
  }
}

export async function DELETE(req: Request, { params }: ProjectIdParam) {
  try {
    const { projectId } = await params;
    const userId = req.headers.get("x-user-id") as string;

    await prisma.projects.delete({
      where: {
        id: projectId,
        userId: userId,
      },
    });

    return NextResponse.json({ message: "Project deleted successfully" });
  } catch {
    return NextResponse.json(
      { error: "Failed to delete project" },
      { status: 500 },
    );
  }
}
