import type { NextRequest } from "next/server";
import { prisma } from "@n8n/db";
import { NextResponse } from "next/server";
import {
  projectCreateSchema,
  getSafeOrderBy,
  getSafeOrderByField,
  parsePaginationParams,
  parseBody,
} from "@/lib/pagination";

export async function GET(req: NextRequest) {
  try {
    const paginationResult = parsePaginationParams(req.nextUrl.searchParams);

    if (!paginationResult.success) {
      return NextResponse.json(
        { error: "Invalid pagination parameters" },
        { status: 400 },
      );
    }

    const { query, limit, skip, orderBy, orderByField } = paginationResult.data;
    const userId = req.headers.get("x-user-id") as string;

    const projects = await prisma.projects.findMany({
      where: {
        ...(query && { name: { contains: query, mode: "insensitive" } }),
        userId: userId,
      },
      skip,
      take: Math.min(limit, 20),
      orderBy: {
        [getSafeOrderByField(orderByField)]: getSafeOrderBy(orderBy),
      },
    });

    return NextResponse.json(projects);
  } catch {
    return NextResponse.json(
      { error: "Failed to get projects" },
      { status: 500 },
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const parsed = await parseBody(req, projectCreateSchema);

    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error }, { status: 400 });
    }

    const userId = req.headers.get("x-user-id") as string;

    const project = await prisma.projects.create({
      data: {
        ...parsed.data,
        userId: userId,
      },
    });

    return NextResponse.json(project, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: "Failed to create project" },
      { status: 500 },
    );
  }
}
