import {
  credentialsCreateSchema,
  parseBody,
} from "@/lib/validation";
import { prisma, type Prisma } from "@n8n/db";
import { PROVIDERS } from "@n8n/actions";
import type { ProviderType } from "@n8n/actions/types";
import { type NextRequest, NextResponse } from "next/server";
import {
  getPaginationOrderBy,
  safeCredentialSelect,
  withListRoute,
  withRoute,
} from "@/lib/api-utils";

const providerTypes = new Set(PROVIDERS.map((provider) => provider.type));

function isProviderType(type: string): type is ProviderType {
  return providerTypes.has(type as ProviderType);
}

export async function GET(req: NextRequest) {
  const typeParam = req.nextUrl.searchParams.get("type");
  if (typeParam && !isProviderType(typeParam)) {
    return NextResponse.json(
      { error: "Invalid credential type" },
      { status: 400 },
    );
  }

  return withListRoute(req, "credential", async ({ userId, params }) => {
    const { query, limit, skip } = params;
    const projectId = req.nextUrl.searchParams.get("projectId");

    const credentials = await prisma.credentials.findMany({
      where: {
        ...(query && { name: { contains: query, mode: "insensitive" } }),
        ...(projectId && { projectId }),
        ...(typeParam && { type: typeParam }),
        project: { userId },
      },
      skip,
      take: limit,
      orderBy: getPaginationOrderBy(params),
      select: safeCredentialSelect,
    });

    return NextResponse.json(credentials);
  });
}

export async function POST(req: NextRequest) {
  const parsed = await parseBody(req, credentialsCreateSchema);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  return withRoute(req, "credential", "create", async (userId) => {
    const { projectId, ...data } = parsed.data;

    const credential = await prisma.credentials.create({
      data: {
        ...data,
        config: data.config as unknown as Prisma.InputJsonValue,
        project: {
          connect: {
            id: projectId,
            userId,
          },
        },
      },
      select: safeCredentialSelect,
    });

    return NextResponse.json(credential, { status: 201 });
  });
}