import { prisma } from "@n8n/db"
import type { WebhookResponsePayload } from "@n8n/actions"
import { getRedis } from "./redis"

const EXECUTION_STREAM = process.env.EXECUTOR_STREAM || "executions"

export class ExecutionQueueError extends Error {}

export async function createExecution(workflow: {
  id: string
  projectId: string
}) {
  return prisma.execution.create({
    data: { workflowId: workflow.id, projectId: workflow.projectId },
  })
}

export async function enqueueExecution(opts: {
  executionId: number
  triggerPayload?: string
  responseKey?: string
}) {
  try {
    const redis = await getRedis()
    await redis.xAdd(EXECUTION_STREAM, "*", {
      executionId: String(opts.executionId),
      ...(opts.triggerPayload && { triggerPayload: opts.triggerPayload }),
      ...(opts.responseKey && { responseKey: opts.responseKey }),
    })
  } catch (error) {
    await markExecutionQueueFailed(opts.executionId)
    throw new ExecutionQueueError(
      "The execution queue is unavailable. Check that Redis and the executor are running.",
      { cause: error }
    )
  }
}

export async function waitForWebhookResponse(
  responseKey: string,
  timeoutSeconds = 25
): Promise<WebhookResponsePayload | null> {
  const redis = await getRedis()
  const blocker = redis.duplicate()
  blocker.on("error", () => {})
  try {
    await blocker.connect()
    const entry = await blocker.blPop(responseKey, timeoutSeconds)
    if (!entry) return null
    return JSON.parse(entry.element) as WebhookResponsePayload
  } catch {
    return null
  } finally {
    await blocker.del(responseKey).catch(() => {})
    await blocker.quit().catch(() => {})
  }
}

async function markExecutionQueueFailed(executionId: number) {
  await prisma.execution
    .update({
      where: { id: executionId },
      data: { status: "ERROR", completedAt: new Date() },
    })
    .catch(() => {})
}
