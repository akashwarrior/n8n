import { decryptSecrets, prisma } from "@n8n/db"
import {
  getActionId,
  parseJson,
  type WebhookResponsePayload,
  type WorkflowEdge,
  type WorkflowNode,
} from "@n8n/actions"
import { executeGraph, type EngineOptions } from "./engine"
import { createSafeFetch } from "./safe-fetch"
import type { NodeRunResult } from "./types"

const NODE_TIMEOUT_MS = Number(process.env.EXECUTOR_NODE_TIMEOUT_MS) || 30_000
const getFetch = (credentialHeader?: string) =>
  createSafeFetch({
    credentialHeader,
    allowPrivate: process.env.EXECUTOR_ALLOW_PRIVATE_NETWORK === "true",
    timeoutMs: Number(process.env.EXECUTOR_HTTP_TIMEOUT_MS) || 60_000,
  })

export type RunExecutionOptions = {
  triggerPayload?: string
  recoverRunning?: boolean
  onWebhookResponse?: (response: WebhookResponsePayload) => Promise<void> | void
}

export async function runExecution(
  executionId: number,
  options: RunExecutionOptions = {}
): Promise<void> {
  const startedAt = Date.now()

  const execution = await prisma.execution.findUnique({
    where: { id: executionId },
    include: { workflow: true },
  })
  // Already finished, deleted, or (unless recovering) running elsewhere.
  if (
    !execution ||
    (execution.status !== "PENDING" &&
      !(execution.status === "RUNNING" && options.recoverRunning))
  ) {
    return
  }

  // Claim the run atomically so two workers never execute it twice.
  const claimed = await prisma.execution.updateMany({
    where: {
      id: execution.id,
      status: execution.status,
      startedAt: execution.startedAt,
    },
    data: { status: "RUNNING", startedAt: new Date() },
  })
  if (claimed.count === 0) return

  const nodes = Array.isArray(execution.workflow.nodes)
    ? (execution.workflow.nodes as unknown as WorkflowNode[])
    : []
  const edges = Array.isArray(execution.workflow.edges)
    ? (execution.workflow.edges as unknown as WorkflowEdge[])
    : []

  if (options.recoverRunning) {
    await prisma.nodeExecution.deleteMany({
      where: { executionId: execution.id },
    })
  }
  await prisma.nodeExecution.createMany({
    data: nodes.map((node) => ({
      executionId: execution.id,
      nodeId: node.id,
      actionId: getActionId(node.data) ?? "",
      provider: node.data?.provider ?? "",
      label: node.data?.label ?? "",
    })),
    skipDuplicates: true,
  })

  const credentialIds = nodes.flatMap((node) => {
    const id = node.data?.config?.credentialId
    return typeof id === "string" && id.trim() ? [id.trim()] : []
  })
  const credentials = credentialIds.length
    ? await prisma.credential.findMany({
        where: { projectId: execution.projectId, id: { in: credentialIds } },
        select: { id: true, provider: true, config: true },
      })
    : []
  let responded = false
  const respond = async (response: WebhookResponsePayload) => {
    if (responded) return
    responded = true
    await options.onWebhookResponse?.(response)
  }

  const { status, results } = await executeGraph({
    nodes,
    edges,
    triggerPayload: options.triggerPayload
      ? parseJson(options.triggerPayload)
      : undefined,
    nodeTimeoutMs: NODE_TIMEOUT_MS,
    getFetch,
    resolveCredentials: (node, provider) => {
      const id = node.data?.config?.credentialId
      if (typeof id !== "string") return null
      const credential = credentials.find(
        (item) => item.id === id.trim() && item.provider === provider
      )
      return credential ? decryptSecrets(credential.config) : null
    },
    onNodeStarted: (node) => markNodeRunning(execution.id, node.id),
    onNodeFinished: (result) => saveNodeResult(execution.id, result),
    onWebhookResponse: respond,
  } satisfies EngineOptions)

  const skippedResults = results.filter((result) => result.status === "SKIPPED")
  await prisma.$transaction([
    ...skippedResults.map((result) =>
      prisma.nodeExecution.update({
        where: {
          executionId_nodeId: {
            executionId: execution.id,
            nodeId: result.nodeId,
          },
        },
        data: resultData(result),
      })
    ),
    prisma.execution.update({
      where: { id: execution.id },
      data: {
        status,
        durationMs: Date.now() - startedAt,
        completedAt: new Date(),
      },
    }),
  ])

  // A webhook caller waiting for a response always gets one.
  await respond(
    status === "ERROR"
      ? {
          statusCode: 500,
          contentType: "application/json",
          headers: {},
          body: {
            error: "Workflow failed before sending a response",
            executionId,
          },
        }
      : {
          statusCode: 200,
          contentType: "application/json",
          headers: {},
          body: { status: "completed", executionId },
        }
  )
}

async function markNodeRunning(executionId: number, nodeId: string) {
  await prisma.nodeExecution
    .update({
      where: { executionId_nodeId: { executionId, nodeId } },
      data: { status: "RUNNING", startedAt: new Date() },
    })
    .catch(() => {})
}

function resultData(result: NodeRunResult) {
  return {
    status: result.status,
    input: result.input as object | undefined,
    output: result.output as object | undefined,
    error: result.error ?? null,
    durationMs: result.durationMs,
    startedAt: result.startedAt,
    completedAt: result.completedAt,
  }
}

async function saveNodeResult(executionId: number, result: NodeRunResult) {
  await prisma.nodeExecution.update({
    where: { executionId_nodeId: { executionId, nodeId: result.nodeId } },
    data: resultData(result),
  })
}
