import { prisma } from "@n8n/db"
import {
  ACTION_IDS,
  PROVIDER_IDS,
  isScheduleDue,
  type WebhookResponsePayload,
  type WorkflowNode,
} from "@n8n/actions"
import { createClient } from "redis"
import { runExecution } from "./runner"

const REDIS_URL = process.env.REDIS_URL || "redis://localhost:6379"
const STREAM = process.env.EXECUTOR_STREAM || "executions"
const GROUP = "executors"
const CONSUMER = `executor-${crypto.randomUUID()}`
const CONCURRENCY = Math.min(
  Math.max(Math.trunc(Number(process.env.EXECUTOR_CONCURRENCY)) || 5, 1),
  50
)
const RECOVER_PENDING =
  (process.env.EXECUTOR_RECOVER_PENDING ?? "true").toLowerCase() !== "false"
const RECOVER_IDLE_MS = 5 * 60_000
const SCHEDULE_SCAN_INTERVAL_MS = 1000
const MAX_SCHEDULE_CATCHUP_SECONDS = 5 * 60
const HEARTBEAT_KEY = "n8n:executor:heartbeat"
const HEARTBEAT_INTERVAL_MS = 5_000
const HEARTBEAT_TTL_SECONDS = 15

const client = createClient({
  url: REDIS_URL,
  socket: {
    reconnectStrategy: (retries) =>
      Math.min(200 * 2 ** Math.min(retries, 6), 5_000),
  },
})
const scheduleClient = client.duplicate()

for (const [label, redis] of [
  ["stream", client],
  ["scheduler", scheduleClient],
] as const) {
  redis.on("error", (error) => {
    if (!shuttingDown) {
      console.error(
        `[executor] redis (${label}) error:`,
        error instanceof Error ? error.message : String(error)
      )
    }
  })
}
const inFlight = new Map<string, Promise<void>>()
let scheduleTimer: ReturnType<typeof setInterval> | undefined
let heartbeatTimer: ReturnType<typeof setInterval> | undefined
let scheduleScanRunning = false
let shuttingDown = false
let lastScheduleScan = Date.now() - 1000

type StreamMessage = {
  id: string
  message: {
    executionId?: string
    triggerPayload?: string
    responseKey?: string
  }
}

async function ensureGroup() {
  try {
    await client.xGroupCreate(STREAM, GROUP, "0", { MKSTREAM: true })
  } catch (error) {
    if (!(error instanceof Error) || !error.message.includes("BUSYGROUP")) {
      throw error
    }
  }
}

async function publishHeartbeat() {
  if (shuttingDown) return
  // Keep long-running jobs from being reclaimed by other workers.
  if (inFlight.size) {
    await scheduleClient
      .xClaimJustId(STREAM, GROUP, CONSUMER, 0, [...inFlight.keys()])
      .catch((error) =>
        console.error("[executor] could not renew pending messages:", error)
      )
  }
  await scheduleClient
    .set(HEARTBEAT_KEY, CONSUMER, {
      expiration: { type: "EX", value: HEARTBEAT_TTL_SECONDS },
    })
    .catch(() => {})
}

function startHeartbeat() {
  void publishHeartbeat()
  heartbeatTimer = setInterval(
    () => void publishHeartbeat(),
    HEARTBEAT_INTERVAL_MS
  )
}

async function publishWebhookResponse(
  responseKey: string,
  payload: WebhookResponsePayload
) {
  try {
    await scheduleClient
      .multi()
      .rPush(responseKey, JSON.stringify(payload))
      .expire(responseKey, 60)
      .exec()
  } catch (error) {
    console.error("[executor] failed to publish webhook response:", error)
  }
}

function scheduledSecondsThrough(now: number): number[] {
  const currentSecond = Math.floor(now / 1000)
  const previousSecond = Math.floor(lastScheduleScan / 1000)
  const firstSecond = Math.max(
    previousSecond + 1,
    currentSecond - MAX_SCHEDULE_CATCHUP_SECONDS + 1
  )

  return Array.from(
    { length: Math.max(currentSecond - firstSecond + 1, 0) },
    (_, index) => firstSecond + index
  )
}

async function queueScheduledExecution(
  workflow: { id: string; projectId: string },
  trigger: WorkflowNode,
  scheduledSecond: number
) {
  const lockKey = `n8n:schedule:${workflow.id}:${trigger.id}:${scheduledSecond}`
  const claimed = await scheduleClient.set(lockKey, CONSUMER, {
    condition: "NX",
    expiration: { type: "EX", value: MAX_SCHEDULE_CATCHUP_SECONDS * 2 },
  })
  if (!claimed) return

  const scheduledAt = new Date(scheduledSecond * 1000)
  const execution = await prisma.execution
    .create({
      data: {
        workflowId: workflow.id,
        projectId: workflow.projectId,
        startedAt: scheduledAt,
      },
    })
    .catch(async (error) => {
      await scheduleClient.del(lockKey).catch(() => {})
      throw error
    })

  try {
    await scheduleClient.xAdd(STREAM, "*", {
      executionId: String(execution.id),
      triggerPayload: JSON.stringify({
        scheduledAt: scheduledAt.toISOString(),
      }),
    })
  } catch (error) {
    await prisma.execution.update({
      where: { id: execution.id },
      data: { status: "ERROR", completedAt: new Date() },
    })
    throw error
  }
}

async function scanScheduleTriggers() {
  if (scheduleScanRunning || shuttingDown) return
  scheduleScanRunning = true

  try {
    const scanThrough = Date.now()
    const seconds = scheduledSecondsThrough(scanThrough)
    if (seconds.length === 0) return

    const workflows = await prisma.workflow.findMany({
      where: {
        isActive: true,
        nodes: {
          array_contains: [
            {
              data: {
                provider: PROVIDER_IDS.TRIGGER,
                config: { actionId: ACTION_IDS.SCHEDULE },
              },
            },
          ],
        },
      },
      select: { id: true, projectId: true, nodes: true },
    })

    for (const workflow of workflows) {
      const nodes = workflow.nodes as unknown as WorkflowNode[]
      const trigger = nodes.find(
        (node) =>
          node.data?.provider === PROVIDER_IDS.TRIGGER &&
          node.data.config?.actionId === ACTION_IDS.SCHEDULE &&
          node.data.enabled !== false
      )
      if (!trigger) continue
      for (const second of seconds) {
        if (
          isScheduleDue(trigger.data?.config ?? {}, new Date(second * 1000))
        ) {
          await queueScheduledExecution(workflow, trigger, second)
        }
      }
    }

    lastScheduleScan = scanThrough
  } catch (error) {
    if (!shuttingDown) {
      console.error("[executor] schedule scan failed:", error)
    }
  } finally {
    scheduleScanRunning = false
  }
}

function startScheduleScanner() {
  void scanScheduleTriggers()
  scheduleTimer = setInterval(
    () => void scanScheduleTriggers(),
    SCHEDULE_SCAN_INTERVAL_MS
  )
}

function parseStream(result: unknown): StreamMessage[] {
  if (!Array.isArray(result)) return []
  return (result as Array<{ messages: StreamMessage[] }>).flatMap(
    (stream) => stream.messages
  )
}

async function handleMessage(message: StreamMessage, recoverRunning: boolean) {
  const { executionId, triggerPayload, responseKey } = message.message

  if (!executionId) return
  const numericExecutionId = Number(executionId)
  if (!Number.isSafeInteger(numericExecutionId) || numericExecutionId <= 0) {
    return
  }

  try {
    await runExecution(numericExecutionId, {
      triggerPayload,
      recoverRunning,
      onWebhookResponse: responseKey
        ? (response) => publishWebhookResponse(responseKey, response)
        : undefined,
    })
  } catch (error) {
    console.error(`[executor] failed to run execution #${executionId}:`, error)
    const completedAt = new Date()
    await prisma.$transaction([
      prisma.execution.updateMany({
        where: {
          id: numericExecutionId,
          status: { in: ["PENDING", "RUNNING"] },
        },
        data: { status: "ERROR", completedAt },
      }),
      prisma.nodeExecution.updateMany({
        where: {
          executionId: numericExecutionId,
          status: { in: ["PENDING", "RUNNING"] },
        },
        data: {
          status: "ERROR",
          error: "Execution stopped unexpectedly",
          completedAt,
        },
      }),
    ])

    if (responseKey) {
      await publishWebhookResponse(responseKey, {
        statusCode: 500,
        contentType: "application/json",
        headers: {},
        body: {
          error: "Execution stopped unexpectedly",
          executionId: numericExecutionId,
        },
      })
    }
  }
}

function dispatch(message: StreamMessage, recovered: boolean) {
  if (inFlight.has(message.id)) return
  const task = handleMessage(message, recovered)
    .then(async () => {
      // This stream has a single consumer group. Release the payload on ACK.
      await scheduleClient
        .multi()
        .xAck(STREAM, GROUP, message.id)
        .xDel(STREAM, message.id)
        .exec()
    })
    .catch((error) => {
      console.error(`[executor] message ${message.id} failed:`, error)
    })
    .finally(() => {
      inFlight.delete(message.id)
    })
  inFlight.set(message.id, task)
}

async function consume() {
  let cursor = "0-0"
  let nextRecovery = 0
  while (!shuttingDown) {
    if (inFlight.size >= CONCURRENCY) {
      await Promise.race(inFlight.values())
      continue
    }

    const availableSlots = CONCURRENCY - inFlight.size
    try {
      // Recover only from the stream, which carries the original trigger data.
      // Recheck periodically even if the worker restarted before the idle limit.
      if (RECOVER_PENDING && Date.now() >= nextRecovery) {
        const result = await client.xAutoClaim(
          STREAM,
          GROUP,
          CONSUMER,
          RECOVER_IDLE_MS,
          cursor,
          { COUNT: availableSlots }
        )
        cursor = result.nextId
        if (cursor === "0-0") nextRecovery = Date.now() + 60_000
        for (const message of result.messages) {
          if (message && !shuttingDown) dispatch(message as StreamMessage, true)
        }
        if (cursor !== "0-0" || result.messages.length) continue
      }
      const result = await client.xReadGroup(
        GROUP,
        CONSUMER,
        [{ key: STREAM, id: ">" }],
        { COUNT: availableSlots, BLOCK: 5000 }
      )
      if (shuttingDown) break
      for (const message of parseStream(result)) dispatch(message, false)
    } catch (error) {
      if (shuttingDown) break
      console.error(
        "[executor] queue read failed, retrying:",
        error instanceof Error ? error.message : String(error)
      )
      await new Promise<void>((resolve) => setTimeout(resolve, 1000))
    }
  }
}

async function main() {
  await client.connect()
  await scheduleClient.connect()
  console.log(`[executor] connected to redis (concurrency=${CONCURRENCY})`)
  await ensureGroup()

  startHeartbeat()
  startScheduleScanner()
  await consume()
}

main().catch((error) => {
  if (shuttingDown) return
  console.error("[executor] fatal:", error)
  process.exit(1)
})

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.on(signal, async () => {
    if (shuttingDown) return
    shuttingDown = true
    console.log(`[executor] shutting down (${signal})`)
    if (scheduleTimer) clearInterval(scheduleTimer)
    if (heartbeatTimer) clearInterval(heartbeatTimer)

    if (inFlight.size > 0) {
      console.log(
        `[executor] waiting for ${inFlight.size} in-flight execution(s)…`
      )
      await Promise.race([
        Promise.allSettled(inFlight.values()),
        new Promise<void>((resolve) => setTimeout(resolve, 10_000)),
      ])
    }

    await Promise.all([
      // Let the shared heartbeat expire. Another worker may still be alive.
      client.quit().catch(() => {}),
      scheduleClient.quit().catch(() => {}),
      prisma.$disconnect().catch(() => {}),
    ])
    process.exit(0)
  })
}
