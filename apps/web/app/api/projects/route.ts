import type { NextRequest } from "next/server";
import { prisma } from "@n8n/db";
import { NextResponse } from "next/server";
import { projectCreateSchema, parseBody } from "@/lib/validation";
import { getPaginationOrderBy, withListRoute, withRoute } from "@/lib/api-utils";

export async function GET(req: NextRequest) {
  return withListRoute(req, "project", async ({ userId, params }) => {
    const { query, limit, skip } = params;

    const projects = await prisma.projects.findMany({
      where: {
        ...(query && { name: { contains: query, mode: "insensitive" } }),
        userId,
      },
      skip,
      take: limit,
      orderBy: getPaginationOrderBy(params),
    });

    return NextResponse.json(projects);
  });
}

export async function POST(req: NextRequest) {
  const parsed = await parseBody(req, projectCreateSchema);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  return withRoute(req, "project", "create", async (userId) => {
    const project = await prisma.projects.create({
      data: {
        ...parsed.data,
        userId: userId,
      },
    });

    return NextResponse.json(project, { status: 201 });
  });
}