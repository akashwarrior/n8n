import {
  credentialsCreateSchema,
  getSafeOrderBy,
  getSafeOrderByField,
  parsePaginationParams,
  parseBody,
} from "@/lib/pagination";
import { prisma } from "@n8n/db";
import { ProviderType } from "@n8n/actions/types";
import { type NextRequest, NextResponse } from "next/server";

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
    const type = searchParams.get("type") as ProviderType | null;
    const userId = req.headers.get("x-user-id") as string;

    const credentials = await prisma.credentials.findMany({
      where: {
        ...(query && { name: { contains: query, mode: "insensitive" } }),
        ...(projectId && { projectId }),
        ...(type && { type }),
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

    return NextResponse.json(credentials);
  } catch (error) {
    console.error("Error getting credentials", error);
    return NextResponse.json(
      { error: "Failed to get credentials" },
      { status: 500 },
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const parsed = await parseBody(req, credentialsCreateSchema);

    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error }, { status: 400 });
    }

    const { projectId, ...data } = parsed.data;
    const userId = req.headers.get("x-user-id") as string;

    const credential = await prisma.credentials.create({
      data: {
        ...data,
        config: data.config as any,
        project: {
          connect: {
            id: projectId,
            userId,
          },
        },
      },
    });

    return NextResponse.json(credential, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: "Failed to create credential" },
      { status: 500 },
    );
  }
}
