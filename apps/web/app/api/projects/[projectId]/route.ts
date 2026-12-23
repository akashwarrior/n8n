import { NextResponse } from "next/server"
import { prisma } from "@n8n/db"
import {
  noContentResponse,
  notFoundResponse,
  parseBody,
  withRoute,
} from "@/lib/api-server"
import { projectUpdateSchema } from "@/lib/validation"

type Params = { params: Promise<{ projectId: string }> }

export async function GET(req: Request, { params }: Params) {
  return withRoute(req, "project", async (userId) => {
    const { projectId } = await params

    const project = await prisma.project.findUnique({
      where: { id: projectId, userId },
    })

    return project ? NextResponse.json(project) : notFoundResponse("Project")
  })
}

export async function PATCH(req: Request, { params }: Params) {
  return withRoute(req, "project", async (userId) => {
    const body = await parseBody(req, projectUpdateSchema)
    if (!body.ok) return body.response

    const { projectId } = await params

    const project = await prisma.project.update({
      where: { id: projectId, userId },
      data: body.data,
    })

    return NextResponse.json(project)
  })
}

export async function DELETE(req: Request, { params }: Params) {
  return withRoute(req, "project", async (userId) => {
    const { projectId } = await params

    await prisma.project.delete({
      where: { id: projectId, userId },
    })

    return noContentResponse()
  })
}
