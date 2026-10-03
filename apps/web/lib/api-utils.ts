import { NextRequest, NextResponse } from "next/server";
import type { Prisma } from "@n8n/db";
import {
  getSafeOrderBy,
  getSafeOrderByField,
  parsePaginationParams,
  type PaginatedParams,
} from "./pagination";

export function getRequestUserId(req: Request): string | null {
  const userId = req.headers.get("x-user-id");
  return userId?.trim() || null;
}

export function unauthorizedResponse() {
  return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
}

export function notFoundResponse(resource: string) {
  return NextResponse.json({ error: `${resource} not found` }, { status: 404 });
}

export function isPrismaNotFound(error: unknown) {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: unknown }).code === "P2025"
  );
}

export async function withRoute(
  req: Request,
  resource: string,
  verb: string,
  handler: (userId: string) => Promise<NextResponse> | NextResponse,
): Promise<NextResponse> {
  const userId = getRequestUserId(req);
  if (!userId) return unauthorizedResponse();

  try {
    return await handler(userId);
  } catch (error) {
    if (isPrismaNotFound(error)) {
      return notFoundResponse(resource);
    }
    return NextResponse.json(
      { error: `Failed to ${verb} ${resource.toLowerCase()}` },
      { status: 500 },
    );
  }
}

export type ListContext = {
  userId: string;
  params: PaginatedParams;
};

export function getListContext(
  req: NextRequest,
): { ok: true; data: ListContext } | { ok: false; response: NextResponse } {
  const paginationResult = parsePaginationParams(req.nextUrl.searchParams);
  if (!paginationResult.success) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Invalid pagination parameters" },
        { status: 400 },
      ),
    };
  }

  const userId = getRequestUserId(req);
  if (!userId) {
    return { ok: false, response: unauthorizedResponse() };
  }

  return { ok: true, data: { userId, params: paginationResult.data } };
}

export async function withListRoute(
  req: NextRequest,
  resource: string,
  handler: (ctx: ListContext) => Promise<NextResponse>,
): Promise<NextResponse> {
  const list = getListContext(req);
  if (!list.ok) return list.response;

  return withRoute(req, resource, "get", async () => {
    return handler(list.data);
  });
}

export function getPaginationOrderBy(params: PaginatedParams) {
  return {
    [getSafeOrderByField(params.orderByField)]: getSafeOrderBy(params.orderBy),
  };
}

export const safeCredentialSelect = {
  id: true,
  name: true,
  type: true,
  projectId: true,
  createdAt: true,
  updatedAt: true,
  project: {
    select: {
      id: true,
      name: true,
    },
  },
} satisfies Prisma.CredentialsSelect;