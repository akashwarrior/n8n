import type { NextRequest } from "next/server"
import { NextResponse } from "next/server"
import { prisma } from "@n8n/db"
import {
  createdResponse,
  getPaginationOrderBy,
  parseBody,
  withListRoute,
  withRoute,
} from "@/lib/api-server"
import { toPage } from "@/lib/pagination"
import { projectCreateSchema } from "@/lib/validation"

export async function GET(req: NextRequest) {
  return withListRoute(req, "project", async ({ userId, params }) => {
    const { q, limit, offset } = params

    const projects = await prisma.project.findMany({
      include: {
        _count: { select: { workflows: true, credentials: true } },
        workflows: {
          select: { id: true },
          orderBy: { updatedAt: "desc" },
          take: 5,
        },
      },
      where: {
        ...(q && { name: { contains: q, mode: "insensitive" } }),
        userId,
      },
      skip: offset,
      take: limit + 1,
      orderBy: getPaginationOrderBy(params),
    })

    return NextResponse.json(toPage(projects, limit))
  })
}

export async function POST(req: NextRequest) {
  return withRoute(req, "project", async (userId) => {
    const body = await parseBody(req, projectCreateSchema)
    if (!body.ok) return body.response

    const project = await prisma.project.create({
      data: { ...body.data, userId },
    })

    return createdResponse(project, `/api/projects/${project.id}`)
  })
}
