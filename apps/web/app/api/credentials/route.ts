import { type NextRequest, NextResponse } from "next/server"
import { encryptSecrets, prisma, type Prisma } from "@n8n/db"
import {
  isCredentialProviderId,
  sanitizeCredentialConfig,
  validateCredentialConfig,
} from "@n8n/actions"
import {
  createdResponse,
  getPaginationOrderBy,
  notFoundResponse,
  parseBody,
  safeCredentialSelect,
  withListRoute,
  withRoute,
} from "@/lib/api-server"
import { toPage } from "@/lib/pagination"
import { credentialCreateSchema } from "@/lib/validation"

export async function GET(req: NextRequest) {
  return withListRoute(req, "credential", async ({ userId, params }) => {
    const provider = req.nextUrl.searchParams.get("provider")
    if (provider && !isCredentialProviderId(provider)) {
      return NextResponse.json(
        { error: "Invalid credential provider" },
        { status: 400 }
      )
    }

    const { q, limit, offset } = params
    const projectId = req.nextUrl.searchParams.get("projectId")

    const credentials = await prisma.credential.findMany({
      where: {
        ...(q && { name: { contains: q, mode: "insensitive" } }),
        ...(projectId && { projectId }),
        ...(provider && { provider }),
        project: { userId },
      },
      skip: offset,
      take: limit + 1,
      orderBy: getPaginationOrderBy(params),
      select: safeCredentialSelect,
    })

    return NextResponse.json(toPage(credentials, limit))
  })
}

export async function POST(req: NextRequest) {
  return withRoute(req, "credential", async (userId) => {
    const body = await parseBody(req, credentialCreateSchema)
    if (!body.ok) return body.response

    const { projectId, ...data } = body.data
    const cleaned = sanitizeCredentialConfig(data.provider, data.config)
    const configProblem = validateCredentialConfig(data.provider, cleaned)
    if (configProblem) {
      return NextResponse.json({ error: configProblem }, { status: 400 })
    }

    const project = await prisma.project.findFirst({
      where: { id: projectId, userId },
      select: { id: true },
    })
    if (!project) return notFoundResponse("Project")

    const credential = await prisma.credential.create({
      data: {
        ...data,
        config: encryptSecrets(cleaned) as unknown as Prisma.InputJsonValue,
        projectId: project.id,
      },
      select: safeCredentialSelect,
    })

    return createdResponse(credential, `/api/credentials/${credential.id}`)
  })
}
