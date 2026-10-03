import { credentialsUpdateSchema, parseBody } from "@/lib/validation";
import { prisma, type Prisma } from "@n8n/db";
import { NextResponse } from "next/server";
import {
  notFoundResponse,
  safeCredentialSelect,
  withRoute,
} from "@/lib/api-utils";

type CredentialsIdParams = { params: Promise<{ credentialsId: string }> };

function getConfigObject(config: Prisma.JsonValue): Record<string, unknown> {
  if (typeof config !== "object" || config === null || Array.isArray(config)) {
    return {};
  }

  return config as Record<string, unknown>;
}

export async function PUT(req: Request, { params }: CredentialsIdParams) {
  const parsed = await parseBody(req, credentialsUpdateSchema);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  return withRoute(req, "credential", "update", async (userId) => {
    const { credentialsId } = await params;
    const { config, ...data } = parsed.data;

    const existingCredentials = await prisma.credentials.findUnique({
      where: {
        id: credentialsId,
        project: {
          userId,
        },
      },
      select: {
        config: true,
      },
    });

    if (!existingCredentials) {
      return notFoundResponse("Credentials");
    }

    const nextData: Prisma.CredentialsUpdateInput = { ...data };

    if (config && Object.keys(config).length > 0) {
      nextData.config = {
        ...getConfigObject(existingCredentials.config),
        ...config,
      } as Prisma.InputJsonValue;
    }

    const credentials = await prisma.credentials.update({
      where: {
        id: credentialsId,
        project: {
          userId,
        },
      },
      data: nextData,
      select: safeCredentialSelect,
    });

    return NextResponse.json(credentials);
  });
}

export async function DELETE(req: Request, { params }: CredentialsIdParams) {
  return withRoute(req, "credential", "delete", async (userId) => {
    const { credentialsId } = await params;

    await prisma.credentials.delete({
      where: {
        id: credentialsId,
        project: {
          userId,
        },
      },
    });

    return NextResponse.json({ message: "Credentials deleted successfully" });
  });
}