import { prisma } from "@n8n/db";
import { createClient } from "redis";
import { findTriggerNode, runExecution } from "./runner";
import type { ExecutorNode } from "./types";

const REDIS_URL = process.env.REDIS_URL || "redis://localhost:6379";
const STREAM = process.env.EXECUTOR_STREAM || "executions";
const GROUP = "executors";
const CONSUMER = `executor-${process.pid ?? Math.random().toString(36).slice(2)}`;
const RECOVER_PENDING =
  (process.env.EXECUTOR_RECOVER_PENDING ?? "true").toLowerCase() !== "false";
const RECOVER_STALE_MINUTES = 5;

const client = createClient({ url: REDIS_URL });

type StreamMessage = {
  id: string;
  message: {
    executionId?: string;
    triggerNodeId?: string;
    triggerPayload?: string;
  };
};

// ---------------------------------------------------------------------------
// Recovery
// ---------------------------------------------------------------------------

async function ensureGroup() {
  try {
    await client.xGroupCreate(STREAM, GROUP, "0", { MKSTREAM: true });
  } catch (error) {
    if (!(error instanceof Error) || !error.message.includes("BUSYGROUP")) {
      throw error;
    }
  }
}

async function recoverStalePendingExecutions() {
  const staleSince = new Date(
    Date.now() - RECOVER_STALE_MINUTES * 60 * 1000,
  );
  const executions = await prisma.workflowExecutions.findMany({
    where: {
      status: { in: ["PENDING", "RUNNING"] },
      startedAt: { lt: staleSince },
    },
    include: { workflow: true },
    take: 25,
  });

  if (executions.length === 0) return;

  for (const execution of executions) {
    const nodes = (execution.workflow.nodes as unknown as ExecutorNode[]) || [];
    const trigger = findTriggerNode(nodes);
    console.log(
      `[executor] recovering stale execution #${execution.id} from ${execution.startedAt.toISOString()}`,
    );
    await runExecution(String(execution.id), trigger?.id);
  }

  console.log(`[executor] recovered ${executions.length} stale execution(s)`);
}

// ---------------------------------------------------------------------------
// Consumer loop
// ---------------------------------------------------------------------------

function parseStream(result: unknown): StreamMessage[] {
  if (!Array.isArray(result)) return [];
  return (
    result as Array<{ messages: StreamMessage[] }>
  ).flatMap((stream) => stream.messages);
}

async function handleMessage(message: StreamMessage) {
  const { executionId, triggerNodeId, triggerPayload } = message.message;

  if (!executionId) return;

  console.log(
    `[executor] received execution #${executionId} (trigger: ${triggerNodeId ?? "any"})`,
  );

  try {
    await runExecution(executionId, triggerNodeId, triggerPayload);
  } catch (error) {
    console.error(
      `[executor] failed to run execution #${executionId}:`,
      error,
    );
    await prisma.workflowExecutions
      .update({
        where: { id: Number(executionId) },
        data: { status: "ERROR", completedAt: new Date() },
      })
      .catch(() => {});
  }
}

async function consume() {
  await ensureGroup();

  while (true) {
    const result = await client.xReadGroup(
      GROUP,
      CONSUMER,
      [{ key: STREAM, id: ">" }],
      { COUNT: 10, BLOCK: 5000 },
    );

    const messages = parseStream(result);
    if (messages.length === 0) continue;

    for (const message of messages) {
      await handleMessage(message);
      await client.xAck(STREAM, GROUP, message.id);
    }
  }
}

// ---------------------------------------------------------------------------
// Entry point
// ---------------------------------------------------------------------------

async function main() {
  await client.connect();
  console.log(`[executor] connected to redis (${REDIS_URL})`);

  if (RECOVER_PENDING) {
    await recoverStalePendingExecutions().catch((error) =>
      console.warn("[executor] recovery failed:", error),
    );
  }

  await consume();
}

main().catch((error) => {
  console.error("[executor] fatal:", error);
  process.exit(1);
});

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.on(signal, async () => {
    console.log(`[executor] shutting down (${signal})`);
    await client.quit().catch(() => {});
    process.exit(0);
  });
}