import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { prisma } from "@n8n/db";
import {
  workflowCreateSchema,
  getSafeOrderBy,
  getSafeOrderByField,
  parsePaginationParams,
  parseBody,
} from "@/lib/pagination";

export async function GET(req: NextRequest) {
  try {
    const searchParams = req.nextUrl.searchParams;
    const paginationResult = parsePaginationParams(searchParams);

    if (!paginationResult.success) {
      return NextResponse.json(
        { error: "Invalid pagination parameters" },
        { status: 400 },
      );
    }

    const { query, limit, skip, orderBy, orderByField } = paginationResult.data;
    const projectId = searchParams.get("projectId");
    const userId = req.headers.get("x-user-id") as string;

    const workflows = await prisma.workflows.findMany({
      where: {
        ...(query && { name: { contains: query, mode: "insensitive" } }),
        ...(projectId && { projectId }),
        project: {
          userId,
        },
      },
      include: {
        project: {
          select: {
            id: true,
            name: true,
          },
        },
      },
      skip,
      take: Math.min(limit, 20),
      orderBy: {
        [getSafeOrderByField(orderByField)]: getSafeOrderBy(orderBy),
      },
    });

    return NextResponse.json(workflows);
  } catch {
    return NextResponse.json(
      { error: "Failed to get workflows" },
      { status: 500 },
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const parsed = await parseBody(req, workflowCreateSchema);

    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error }, { status: 400 });
    }

    const { projectId, nodes, edges, ...data } = parsed.data;
    const userId = req.headers.get("x-user-id") as string;

    const workflow = await prisma.workflows.create({
      data: {
        ...data,
        nodes: nodes as any,
        edges: edges as any,
        project: {
          connect: {
            id: projectId,
            userId,
          },
        },
      },
    });

    return NextResponse.json(workflow, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: "Failed to create workflow" },
      { status: 500 },
    );
  }
}
