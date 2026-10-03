import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { prisma, type Prisma } from "@n8n/db";
import {
  workflowCreateSchema,
  parseBody,
} from "@/lib/validation";
import { getPaginationOrderBy, withListRoute, withRoute } from "@/lib/api-utils";

export async function GET(req: NextRequest) {
  return withListRoute(req, "workflow", async ({ userId, params }) => {
    const { query, limit, skip } = params;
    const projectId = req.nextUrl.searchParams.get("projectId");

    const workflows = await prisma.workflows.findMany({
      where: {
        ...(query && { name: { contains: query, mode: "insensitive" } }),
        ...(projectId && { projectId }),
        project: { userId },
      },
      include: {
        project: { select: { id: true, name: true } },
      },
      skip,
      take: limit,
      orderBy: getPaginationOrderBy(params),
    });

    return NextResponse.json(workflows);
  });
}

export async function POST(req: NextRequest) {
  const parsed = await parseBody(req, workflowCreateSchema);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  return withRoute(req, "workflow", "create", async (userId) => {
    const { projectId, nodes, edges, ...data } = parsed.data;

    const workflow = await prisma.workflows.create({
      data: {
        ...data,
        nodes: nodes as unknown as Prisma.InputJsonValue,
        edges: edges as unknown as Prisma.InputJsonValue,
        project: {
          connect: {
            id: projectId,
            userId,
          },
        },
      },
    });

    return NextResponse.json(workflow, { status: 201 });
  });
}