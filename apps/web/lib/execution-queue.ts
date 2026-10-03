import { prisma } from "@n8n/db";
import { createClient } from "redis";
import type { WorkflowNode } from "@n8n/actions/types";

export const EXECUTION_STREAM = process.env.EXECUTOR_STREAM || "executions";

export class ExecutionQueueError extends Error {}

export function toNodeExecutionCreateMany(nodes: WorkflowNode[]) {
  return nodes.map((node) => ({
    nodeId: node.id,
    actionId: (node.data?.config?.actionId as string) || "",
    nodeType: node.data?.provider || "",
    nodeName: node.data?.label || "",
  }));
}

export async function createExecutionWithNodes(opts: {
  workflowId: string;
  projectId: string;
  nodes: WorkflowNode[];
}) {
  return prisma.workflowExecutions.create({
    data: {
      workflowId: opts.workflowId,
      projectId: opts.projectId,
      nodeExecutions: {
        createMany: {
          data: toNodeExecutionCreateMany(opts.nodes),
        },
      },
    },
  });
}

export async function enqueueExecution(opts: {
  executionId: number;
  triggerNodeId: string;
  triggerPayload?: string;
}) {
  const redis = createClient({
    url: process.env.REDIS_URL || "redis://localhost:6379",
  });

  try {
    await redis.connect();
    await redis.xAdd(EXECUTION_STREAM, "*", {
      executionId: String(opts.executionId),
      triggerNodeId: opts.triggerNodeId,
      ...(opts.triggerPayload && { triggerPayload: opts.triggerPayload }),
    });
  } catch (error) {
    await markExecutionQueueFailed(opts.executionId);
    throw new ExecutionQueueError(
      "Failed to queue execution. Make sure Redis is running and the executor process is up.",
      { cause: error },
    );
  } finally {
    await redis.close().catch(() => {});
  }
}

async function markExecutionQueueFailed(executionId: number) {
  await prisma.workflowExecutions
    .update({
      where: { id: executionId },
      data: { status: "ERROR", completedAt: new Date() },
    })
    .catch(() => {});
  await prisma.nodeExecutions
    .updateMany({
      where: { executionId },
      data: {
        status: "ERROR",
        error: "Failed to queue execution (is the executor/Redis running?)",
        completedAt: new Date(),
      },
    })
    .catch(() => {});
}