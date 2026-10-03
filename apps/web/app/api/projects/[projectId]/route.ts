import { projectUpdateSchema, parseBody } from "@/lib/validation";
import { NextResponse } from "next/server";
import { prisma } from "@n8n/db";
import { withRoute } from "@/lib/api-utils";

type ProjectIdParam = { params: Promise<{ projectId: string }> };

export async function PATCH(req: Request, { params }: ProjectIdParam) {
  const parsed = await parseBody(req, projectUpdateSchema);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  return withRoute(req, "project", "update", async (userId) => {
    const { projectId } = await params;

    const project = await prisma.projects.update({
      where: {
        id: projectId,
        userId: userId,
      },
      data: parsed.data,
    });

    return NextResponse.json(project);
  });
}

export async function DELETE(req: Request, { params }: ProjectIdParam) {
  return withRoute(req, "project", "delete", async (userId) => {
    const { projectId } = await params;

    await prisma.projects.delete({
      where: {
        id: projectId,
        userId: userId,
      },
    });

    return NextResponse.json({ message: "Project deleted successfully" });
  });
}