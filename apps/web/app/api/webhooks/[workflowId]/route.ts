import crypto from "node:crypto"
import { NextRequest, NextResponse } from "next/server"
import { decryptSecrets, prisma } from "@n8n/db"
import {
  ACTION_IDS,
  PROVIDER_IDS,
  filterWebhookHeaders,
  type WorkflowNode,
} from "@n8n/actions"
import {
  ExecutionQueueError,
  createExecution,
  enqueueExecution,
  waitForWebhookResponse,
} from "@/lib/execution-queue"
import { rateLimit } from "@/lib/rate-limit"

const MAX_BODY_BYTES = 256 * 1024
const SENSITIVE_HEADERS = new Set([
  "cookie",
  "authorization",
  "proxy-authorization",
])
const WEBHOOK_LIMIT_PER_MINUTE = Number(process.env.WEBHOOK_RATE_LIMIT) || 60
const SYNC_RESPONSE_TIMEOUT_SECONDS = 25

type Params = { params: Promise<{ workflowId: string }> }

function constantTimeEquals(a: string, b: string): boolean {
  const bufA = Buffer.from(a)
  const bufB = Buffer.from(b)
  if (bufA.length !== bufB.length) return false
  return crypto.timingSafeEqual(bufA, bufB)
}

function verifyWebhookAuth(
  req: NextRequest,
  rawBody: Buffer,
  cred: Record<string, string>
): { ok: boolean; strippedHeader?: string } {
  const authType = cred.authType || "header"
  const secret = cred.secret || ""
  if (!secret) return { ok: false }

  if (authType === "bearer") {
    const authHeader = req.headers.get("authorization") || ""
    const match = authHeader.match(/^Bearer\s+(.+)$/i)
    const token = match?.[1]?.trim() ?? ""
    return { ok: Boolean(token) && constantTimeEquals(token, secret) }
  }

  const headerName = (cred.headerName || "X-Webhook-Secret").toLowerCase()
  const provided = req.headers.get(headerName) || ""

  if (authType === "header") {
    return {
      ok: Boolean(provided) && constantTimeEquals(provided, secret),
      strippedHeader: headerName,
    }
  }

  if (authType === "hmac-sha256") {
    const normalized = provided
      .replace(/^sha256=/i, "")
      .trim()
      .toLowerCase()
    if (!/^[0-9a-f]{64}$/.test(normalized)) {
      return { ok: false, strippedHeader: headerName }
    }
    const expected = crypto
      .createHmac("sha256", secret)
      .update(rawBody)
      .digest("hex")
    return {
      ok: constantTimeEquals(normalized, expected),
      strippedHeader: headerName,
    }
  }

  return { ok: false }
}

async function readCappedBody(
  req: NextRequest,
  maxBytes: number
): Promise<Buffer | NextResponse> {
  if (!req.body) return Buffer.alloc(0)
  const reader = req.body.getReader()
  const chunks: Uint8Array[] = []
  let total = 0

  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      total += value.byteLength
      if (total > maxBytes) {
        await reader.cancel().catch(() => {})
        return NextResponse.json(
          { error: "Payload too large" },
          { status: 413 }
        )
      }
      chunks.push(value)
    }
  } catch {
    return NextResponse.json(
      { error: "Could not read request body" },
      { status: 400 }
    )
  }

  return Buffer.concat(chunks, total)
}

const BODYLESS_STATUSES = new Set([204, 205, 304])

async function handleWebhook(req: NextRequest, context: Params) {
  const { workflowId } = await context.params
  const method = req.method

  try {
    const limit = await rateLimit(
      `webhook:${workflowId}`,
      WEBHOOK_LIMIT_PER_MINUTE,
      60
    ).catch(() => null)
    if (!limit) {
      return NextResponse.json(
        { error: "The execution queue is unavailable" },
        { status: 503 }
      )
    }
    if (!limit.ok) {
      return NextResponse.json(
        { error: "Too many requests" },
        { status: 429, headers: { "Retry-After": String(limit.retryAfter) } }
      )
    }

    const workflow = await prisma.workflow.findUnique({
      where: { id: workflowId },
    })
    if (!workflow) {
      return NextResponse.json({ error: "Workflow not found" }, { status: 404 })
    }
    if (!workflow.isActive) {
      return NextResponse.json(
        { error: "Workflow is inactive" },
        { status: 409 }
      )
    }

    const webhookNode = (workflow.nodes as unknown as WorkflowNode[]).find(
      (node) =>
        node.data?.provider === PROVIDER_IDS.TRIGGER &&
        node.data.config?.actionId === ACTION_IDS.WEBHOOK
    )
    if (!webhookNode?.data) {
      return NextResponse.json(
        { error: "Workflow has no webhook trigger" },
        { status: 400 }
      )
    }
    if (webhookNode.data.enabled === false) {
      return NextResponse.json(
        { error: "Webhook trigger is disabled" },
        { status: 409 }
      )
    }

    const config = webhookNode.data.config ?? {}
    const configuredMethod = String(config.method || "POST").toUpperCase()
    if (configuredMethod !== method) {
      return NextResponse.json(
        { error: `Expected ${configuredMethod} request, got ${method}` },
        { status: 405, headers: { Allow: configuredMethod } }
      )
    }

    const declaredLength = Number(req.headers.get("content-length"))
    if (declaredLength > MAX_BODY_BYTES) {
      return NextResponse.json({ error: "Payload too large" }, { status: 413 })
    }

    const rawBody = await readCappedBody(req, MAX_BODY_BYTES)
    if (rawBody instanceof NextResponse) return rawBody

    const strippedHeaders = new Set(SENSITIVE_HEADERS)
    const credentialId =
      typeof config.credentialId === "string" ? config.credentialId.trim() : ""
    if (credentialId) {
      const credential = await prisma.credential.findFirst({
        where: {
          id: credentialId,
          projectId: workflow.projectId,
          provider: PROVIDER_IDS.WEBHOOK,
        },
        select: { config: true },
      })
      if (!credential) {
        return NextResponse.json(
          { error: "Webhook authentication credential is missing" },
          { status: 500 }
        )
      }
      const secrets = decryptSecrets(credential.config)
      const check = verifyWebhookAuth(req, rawBody, secrets)
      if (!check.ok) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
      }
      if (check.strippedHeader) {
        strippedHeaders.add(check.strippedHeader)
      }
    }

    let body: unknown = {}
    if (method !== "GET") {
      const text = rawBody.toString("utf8")
      const contentType = req.headers.get("content-type") || ""
      if (/\bjson\b/i.test(contentType)) {
        try {
          body = text ? JSON.parse(text) : {}
        } catch {
          return NextResponse.json(
            { error: "Invalid JSON body" },
            { status: 400 }
          )
        }
      } else {
        body = text
      }
    }

    const headers = Object.fromEntries(
      [...req.headers].filter(([name]) => !strippedHeaders.has(name))
    )
    const payload = {
      method,
      headers,
      query: Object.fromEntries(req.nextUrl.searchParams),
      body,
    }

    const execution = await createExecution(workflow)

    const waitForNode = config.responseMode === "respond_node"
    const responseKey = waitForNode
      ? `n8n:webhook-res:${crypto.randomUUID()}`
      : undefined

    await enqueueExecution({
      executionId: execution.id,
      triggerPayload: JSON.stringify(payload),
      responseKey,
    })

    if (responseKey) {
      const custom = await waitForWebhookResponse(
        responseKey,
        SYNC_RESPONSE_TIMEOUT_SECONDS
      )
      if (!custom) {
        return NextResponse.json(
          {
            error: "Workflow did not respond in time",
            executionId: execution.id,
          },
          { status: 504 }
        )
      }

      const responseHeaders = new Headers()
      for (const [key, value] of Object.entries(
        filterWebhookHeaders(custom.headers)
      )) {
        try {
          responseHeaders.set(key, value)
        } catch {}
      }
      const status =
        custom.statusCode >= 200 && custom.statusCode <= 599
          ? custom.statusCode
          : 200
      responseHeaders.set("x-execution-id", String(execution.id))
      responseHeaders.set(
        "content-security-policy",
        "sandbox; default-src 'none'; style-src 'unsafe-inline'"
      )
      responseHeaders.set("x-content-type-options", "nosniff")

      if (BODYLESS_STATUSES.has(status)) {
        return new NextResponse(null, { status, headers: responseHeaders })
      }

      responseHeaders.set("content-type", custom.contentType)
      const serializedBody =
        custom.contentType === "application/json"
          ? JSON.stringify(custom.body)
          : String(custom.body ?? "")

      return new NextResponse(serializedBody, {
        status,
        headers: responseHeaders,
      })
    }

    return NextResponse.json(
      { status: "queued", executionId: execution.id },
      {
        status: 202,
        headers: { Location: `/api/executions/${execution.id}` },
      }
    )
  } catch (error) {
    if (error instanceof ExecutionQueueError) {
      return NextResponse.json({ error: error.message }, { status: 503 })
    }
    console.error("Failed to handle webhook:", error)
    return NextResponse.json(
      { error: "Failed to handle webhook" },
      { status: 500 }
    )
  }
}

export {
  handleWebhook as GET,
  handleWebhook as POST,
  handleWebhook as PUT,
  handleWebhook as PATCH,
  handleWebhook as DELETE,
}
