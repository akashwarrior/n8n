import { NextResponse } from "next/server"
import { decryptSecrets, encryptSecrets, prisma, type Prisma } from "@n8n/db"
import {
  sanitizeCredentialConfig,
  validateCredentialConfig,
} from "@n8n/actions"
import {
  noContentResponse,
  notFoundResponse,
  parseBody,
  safeCredentialSelect,
  withRoute,
} from "@/lib/api-server"
import { credentialUpdateSchema } from "@/lib/validation"

type Params = { params: Promise<{ credentialId: string }> }

export async function GET(req: Request, { params }: Params) {
  return withRoute(req, "credential", async (userId) => {
    const { credentialId } = await params

    const credential = await prisma.credential.findUnique({
      where: { id: credentialId, project: { userId } },
      select: safeCredentialSelect,
    })

    return credential
      ? NextResponse.json(credential)
      : notFoundResponse("Credential")
  })
}

export async function PATCH(req: Request, { params }: Params) {
  return withRoute(req, "credential", async (userId) => {
    const body = await parseBody(req, credentialUpdateSchema)
    if (!body.ok) return body.response

    const { credentialId } = await params
    const { config, ...data } = body.data

    const existing = await prisma.credential.findUnique({
      where: { id: credentialId, project: { userId } },
      select: { provider: true, config: true },
    })
    if (!existing) return notFoundResponse("Credential")

    const nextData: Prisma.CredentialUpdateInput = { ...data }
    if (config && Object.keys(config).length > 0) {
      const merged = {
        ...decryptSecrets(existing.config),
        ...config,
      }
      const cleaned = sanitizeCredentialConfig(existing.provider, merged)
      const configProblem = validateCredentialConfig(existing.provider, cleaned)
      if (configProblem) {
        return NextResponse.json({ error: configProblem }, { status: 400 })
      }
      nextData.config = encryptSecrets(
        cleaned
      ) as unknown as Prisma.InputJsonValue
    }

    const credential = await prisma.credential.update({
      where: { id: credentialId, project: { userId } },
      data: nextData,
      select: safeCredentialSelect,
    })

    return NextResponse.json(credential)
  })
}

export async function DELETE(req: Request, { params }: Params) {
  return withRoute(req, "credential", async (userId) => {
    const { credentialId } = await params

    await prisma.credential.delete({
      where: { id: credentialId, project: { userId } },
    })

    return noContentResponse()
  })
}
