import { prisma } from "@n8n/db";
import { mapCredentials, parseJson, PROVIDER_TYPES } from "@n8n/actions/server";
import { executeGraph, type EngineOptions } from "./engine";
import type {
  ExecutorEdge,
  ExecutorNode,
  NodeRunResult,
  TriggerPayload,
} from "./types";

const SIMULATE_ALL = process.env.EXECUTOR_SIMULATE_ALL === "true";
const SIMULATE_DELAY_MS = Number(process.env.EXECUTOR_NODE_DELAY_MS || 400);

export function findTriggerNode(
  nodes: ExecutorNode[],
  triggerNodeId?: string,
): ExecutorNode | undefined {
  return (
    nodes.find((n) => n.id === triggerNodeId) ??
    nodes.find((n) => n.data?.provider === PROVIDER_TYPES.TRIGGERS)
  );
}

type CredentialRecord = {
  id: string;
  type: string;
  config: unknown;
};

export async function runExecution(
  executionId: string,
  triggerNodeId?: string,
  rawTriggerPayload?: string,
): Promise<void> {
  const startedAt = Date.now();
  const log = (message: string) =>
    console.log(`[executor] #${executionId} ${message}`);

  const execution = await prisma.workflowExecutions.findUnique({
    where: { id: Number(executionId) },
    include: { workflow: true, nodeExecutions: true },
  });

  if (!execution) {
    log("execution not found, skipping");
    return;
  }

  await prisma.workflowExecutions.update({
    where: { id: execution.id },
    data: { status: "RUNNING", startedAt: new Date() },
  });

  const nodes = (execution.workflow.nodes as unknown as ExecutorNode[]) || [];
  const edges = (execution.workflow.edges as unknown as ExecutorEdge[]) || [];

  const trigger = findTriggerNode(nodes, triggerNodeId);
  if (!trigger) {
    log("no trigger node found, marking execution as error");
    await finishExecution(execution.id, "ERROR", startedAt);
    return;
  }

  const credentials = await loadCredentials(execution.projectId);

  const { status, results } = await executeGraph({
    nodes,
    edges,
    triggerNodeId: trigger.id,
    triggerPayload: parseTriggerPayload(rawTriggerPayload),
    simulateAll: SIMULATE_ALL,
    simulateDelayMs: SIMULATE_DELAY_MS,
    resolveCredentials: (node) => resolveNodeCredentials(node, credentials),
    onNodeStarted: (node) => markNodeRunning(execution.id, node.id),
  } satisfies EngineOptions);

  await persistResults(execution.id, nodes, results);
  await finishExecution(execution.id, status, startedAt);
}

// ---------------------------------------------------------------------------
// Credentials
// ---------------------------------------------------------------------------

async function loadCredentials(projectId: string): Promise<CredentialRecord[]> {
  try {
    return await prisma.credentials.findMany({ where: { projectId } });
  } catch {
    return [];
  }
}

function resolveNodeCredentials(
  node: ExecutorNode,
  credentials: CredentialRecord[],
): Record<string, string> {
  const config = node.data?.config || {};
  const credentialId = config.credentialId as string | undefined;
  const providerType = node.data?.provider;

  if (!credentialId || !providerType) return {};

  const credential = credentials.find(
    (c) => c.id === credentialId && c.type === providerType,
  );

  if (!credential) return {};

  const credentialConfig =
    credential.config && typeof credential.config === "object"
      ? (credential.config as Record<string, unknown>)
      : {};

  return mapCredentials(providerType, credentialConfig);
}

// ---------------------------------------------------------------------------
// Persistence
// ---------------------------------------------------------------------------

function parseTriggerPayload(raw: string | undefined): TriggerPayload {
  return raw ? parseJson(raw) : undefined;
}

async function markNodeRunning(executionId: number, nodeId: string) {
  await prisma.nodeExecutions
    .updateMany({
      where: { executionId, nodeId },
      data: { status: "RUNNING", startedAt: new Date() },
    })
    .catch(() => {});
}

async function saveNodeResult(
  executionId: number,
  node: ExecutorNode,
  result: NodeRunResult,
) {
  const existing = await prisma.nodeExecutions.findFirst({
    where: { executionId, nodeId: result.nodeId },
    select: { id: true },
  });

  const data = {
    status: result.status,
    input: result.input as object | undefined,
    output: result.output as object | undefined,
    error: result.error ?? null,
    duration: result.durationMs,
    startedAt: result.startedAt,
    completedAt: result.completedAt,
  };

  if (existing) {
    await prisma.nodeExecutions.update({ where: { id: existing.id }, data });
  } else {
    await prisma.nodeExecutions.create({
      data: {
        ...data,
        executionId,
        nodeId: result.nodeId,
        nodeName: node.data?.label ?? "",
        nodeType: node.data?.provider ?? "",
        actionId: (node.data?.config?.actionId as string) ?? "",
      },
    });
  }
}

async function persistResults(
  executionId: number,
  nodes: ExecutorNode[],
  results: NodeRunResult[],
) {
  for (const result of results) {
    const node = nodes.find((n) => n.id === result.nodeId);
    if (!node) continue;
    await saveNodeResult(executionId, node, result);
  }
}

async function finishExecution(
  executionId: number,
  status: "SUCCESS" | "ERROR",
  startedAt: number,
) {
  await prisma.workflowExecutions.update({
    where: { id: executionId },
    data: {
      status,
      duration: Date.now() - startedAt,
      completedAt: new Date(),
    },
  });
}