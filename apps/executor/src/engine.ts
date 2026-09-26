import {
  ACTION_REGISTRY,
  ACTION_IDS,
  PROVIDER_TYPES,
  parseJson,
  sleep,
  type ExecutionContext,
  type RegistryAction,
} from "@n8n/actions/server";
import { buildAliasIndex, resolveConfigExpressions } from "./expressions";
import type {
  ExecutorEdge,
  ExecutorNode,
  NodeRunResult,
  TriggerPayload,
} from "./types";

export type EngineOptions = {
  nodes: ExecutorNode[];
  edges: ExecutorEdge[];
  triggerNodeId: string;
  triggerPayload?: TriggerPayload;
  simulateAll?: boolean;
  simulateDelayMs?: number;
  resolveCredentials?: (
    node: ExecutorNode,
  ) => Promise<Record<string, string>> | Record<string, string>;
  onNodeStarted?: (node: ExecutorNode) => Promise<void> | void;
};

export type EngineResult = {
  status: "SUCCESS" | "ERROR";
  results: NodeRunResult[];
};

type WorkflowGraph = {
  sourcesByTarget: Map<string, string[]>;
  targetsBySource: Map<string, string[]>;
};

type CancelContext = {
  cancelled: Set<string>;
  results: NodeRunResult[];
  graph: WorkflowGraph;
  reachable: Set<string>;
};

type RunState = {
  hasError: boolean;
  stoppedByCondition: boolean;
};

// ---------------------------------------------------------------------------
// Graph helpers
// ---------------------------------------------------------------------------

function buildGraph(edges: ExecutorEdge[]): WorkflowGraph {
  const sourcesByTarget = new Map<string, string[]>();
  const targetsBySource = new Map<string, string[]>();

  for (const edge of edges) {
    const sources = sourcesByTarget.get(edge.target) || [];
    sources.push(edge.source);
    sourcesByTarget.set(edge.target, sources);

    const targets = targetsBySource.get(edge.source) || [];
    targets.push(edge.target);
    targetsBySource.set(edge.source, targets);
  }

  return { sourcesByTarget, targetsBySource };
}

function reachableFrom(graph: WorkflowGraph, start: string): Set<string> {
  const reachable = new Set<string>([start]);
  const queue = [start];

  while (queue.length) {
    const current = queue.shift()!;
    for (const target of graph.targetsBySource.get(current) || []) {
      if (!reachable.has(target)) {
        reachable.add(target);
        queue.push(target);
      }
    }
  }

  return reachable;
}

// ---------------------------------------------------------------------------
// Cancellation
// ---------------------------------------------------------------------------

function emitCancelled(nodeId: string, reason: string, ctx: CancelContext) {
  if (ctx.cancelled.has(nodeId)) return;
  ctx.cancelled.add(nodeId);
  ctx.results.push(cancelledResult(nodeId, reason));
}

function cancelDownstream(sourceId: string, reason: string, ctx: CancelContext) {
  const queue = [...(ctx.graph.targetsBySource.get(sourceId) || [])];
  while (queue.length) {
    const target = queue.shift()!;
    if (!ctx.reachable.has(target) || ctx.cancelled.has(target)) continue;
    emitCancelled(target, reason, ctx);
    queue.push(...(ctx.graph.targetsBySource.get(target) || []));
  }
}

function skipNode(nodeId: string, reason: string, ctx: CancelContext) {
  if (ctx.cancelled.has(nodeId)) return;
  emitCancelled(nodeId, reason, ctx);
  cancelDownstream(nodeId, reason, ctx);
}

function getSkipReason(
  node: ExecutorNode,
  state: RunState,
  isCancelled: boolean,
): string | null {
  if (node.data?.enabled === false) return "Node is disabled";
  if (state.stoppedByCondition) return "Skipped: condition was not met";
  if (state.hasError || isCancelled) return "Skipped: a previous node failed";
  return null;
}

function cancelledResult(nodeId: string, error: string): NodeRunResult {
  const now = new Date();
  return {
    nodeId,
    status: "CANCELLED",
    simulated: false,
    error,
    durationMs: 0,
    startedAt: now,
    completedAt: now,
  };
}

// ---------------------------------------------------------------------------
// Main execution
// ---------------------------------------------------------------------------

export async function executeGraph(
  options: EngineOptions,
): Promise<EngineResult> {
  const { nodes, edges, triggerNodeId } = options;
  const results: NodeRunResult[] = [];
  const cancelled = new Set<string>();

  const nodeById = new Map(nodes.map((n) => [n.id, n]));
  const triggerNode = nodeById.get(triggerNodeId);
  if (!triggerNode || !triggerNode.data?.provider) {
    return {
      status: "ERROR",
      results: nodes.map((n) =>
        cancelledResult(n.id, "Invalid or missing trigger node"),
      ),
    };
  }

  const graph = buildGraph(edges);
  const reachable = reachableFrom(graph, triggerNodeId);
  const cancelCtx: CancelContext = { cancelled, results, graph, reachable };

  for (const node of nodes) {
    if (!reachable.has(node.id)) {
      emitCancelled(node.id, "Node is not connected to the trigger", cancelCtx);
    }
  }

  const pendingDeps = new Map<string, number>();
  for (const node of nodes) {
    if (!reachable.has(node.id)) continue;
    const upstream = (graph.sourcesByTarget.get(node.id) || []).filter((s) =>
      reachable.has(s),
    );
    pendingDeps.set(node.id, node.id === triggerNodeId ? 0 : upstream.length);
  }

  const outputs = new Map<string, unknown>();
  const state: RunState = { hasError: false, stoppedByCondition: false };

  const ready = nodes
    .filter((n) => reachable.has(n.id) && pendingDeps.get(n.id) === 0)
    .map((n) => n.id);

  while (ready.length) {
    const currentId = ready.shift()!;
    const node = nodeById.get(currentId)!;

    const skipReason = getSkipReason(node, state, cancelled.has(currentId));
    if (skipReason) {
      skipNode(currentId, skipReason, cancelCtx);
      continue;
    }

    const result = await runNode(node, options, outputs);
    result.output = enrichOutput(node, result.output);
    results.push(result);
    outputs.set(currentId, result.output);

    if (result.status === "ERROR") {
      state.hasError = true;
      cancelDownstream(currentId, "Skipped: a previous node failed", cancelCtx);
      continue;
    }

    if (isConditionFalse(node, result)) {
      state.stoppedByCondition = true;
      cancelDownstream(currentId, "Skipped: condition was not met", cancelCtx);
      continue;
    }

    for (const target of graph.targetsBySource.get(currentId) || []) {
      if (!reachable.has(target) || cancelled.has(target)) continue;
      const remaining = (pendingDeps.get(target) || 1) - 1;
      pendingDeps.set(target, remaining);
      if (remaining === 0) ready.push(target);
    }
  }

  return { status: state.hasError ? "ERROR" : "SUCCESS", results };
}

// ---------------------------------------------------------------------------
// Node execution
// ---------------------------------------------------------------------------

function isConditionFalse(node: ExecutorNode, result: NodeRunResult): boolean {
  if (
    node.data?.provider !== PROVIDER_TYPES.SYSTEM ||
    node.data.config?.actionId !== ACTION_IDS.CONDITION
  ) {
    return false;
  }
  const output = result.output as { value?: unknown } | undefined;
  return output?.value === false;
}

function enrichOutput(node: ExecutorNode, output: unknown): unknown {
  if (
    node.data?.provider !== PROVIDER_TYPES.SYSTEM ||
    node.data.config?.actionId !== ACTION_IDS.HTTP_REQUEST ||
    typeof output !== "object" ||
    output === null
  ) {
    return output;
  }

  const record = output as Record<string, unknown>;
  if (typeof record.body !== "string") return output;

  const parsed = parseJson(record.body);
  if (Object.keys(parsed).length === 0) return output;

  return { ...record, ...parsed };
}

async function runNode(
  node: ExecutorNode,
  options: EngineOptions,
  outputs: Map<string, unknown>,
): Promise<NodeRunResult> {
  const config = node.data?.config || {};
  const providerType = node.data?.provider;
  const actionId = (config.actionId as string) || "";
  const startedAt = new Date();

  if (options.onNodeStarted) {
    await options.onNodeStarted(node);
  }

  if (!providerType || !actionId) {
    return errorResult(
      node,
      { config },
      "Node has no provider or action configured",
      startedAt,
    );
  }

  const registryEntry = ACTION_REGISTRY[providerType]?.[actionId];
  if (!registryEntry) {
    return errorResult(
      node,
      { config },
      `Unknown action "${providerType}:${actionId}"`,
      startedAt,
    );
  }

  const input = resolveConfigExpressions(
    config,
    buildAliasIndex(
      Array.from(options.nodes, (n) => ({
        id: n.id,
        name: n.data?.label ?? "",
      })),
      outputs,
    ),
  );

  if (providerType === PROVIDER_TYPES.TRIGGERS) {
    input.payload = options.triggerPayload;
  }

  const credentials = await resolveCredentials(node, options);
  const simulate =
    options.simulateAll === true ||
    (registryEntry.requiresCredential &&
      Object.keys(credentials).length === 0);

  const context: ExecutionContext = { credentials, simulate };

  if (simulate) {
    await waitSimulatedDelay(options.simulateDelayMs);
  }

  const output = await runAction(registryEntry, input, context);
  const result = completeResult(node, input, output, startedAt, simulate);

  if (output?.success === false) {
    return {
      ...result,
      status: "ERROR",
      error: (output.error as string) || "Action failed",
    };
  }

  return result;
}

async function resolveCredentials(
  node: ExecutorNode,
  options: EngineOptions,
): Promise<Record<string, string>> {
  if (!options.resolveCredentials) return {};
  try {
    return await options.resolveCredentials(node);
  } catch {
    return {};
  }
}

function errorResult(
  node: ExecutorNode,
  input: Record<string, unknown>,
  error: string,
  startedAt: Date,
): NodeRunResult {
  return {
    nodeId: node.id,
    status: "ERROR",
    simulated: false,
    input,
    error,
    durationMs: Date.now() - startedAt.getTime(),
    startedAt,
    completedAt: new Date(),
  };
}

function completeResult(
  node: ExecutorNode,
  input: Record<string, unknown>,
  output: unknown,
  startedAt: Date,
  simulated: boolean,
): NodeRunResult {
  return {
    nodeId: node.id,
    status: "SUCCESS",
    simulated,
    input,
    output,
    error: null,
    durationMs: Date.now() - startedAt.getTime(),
    startedAt,
    completedAt: new Date(),
  };
}

async function runAction(
  registryEntry: RegistryAction,
  input: Record<string, unknown>,
  context: ExecutionContext,
): Promise<any> {
  const fn =
    context.simulate && registryEntry.simulate
      ? registryEntry.simulate
      : registryEntry.run;

  const timeoutMs = Number(process.env.EXECUTOR_NODE_TIMEOUT_MS || 30000);
  try {
    return await Promise.race([
      Promise.resolve(fn.call(null, input, context)),
      new Promise((_, reject) =>
        setTimeout(
          () => reject(new Error(`Node timed out after ${timeoutMs}ms`)),
          timeoutMs,
        ),
      ),
    ]);
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Node execution failed",
    };
  }
}

function waitSimulatedDelay(delayMs?: number) {
  const base = delayMs ?? 400;
  if (base <= 0) return;
  const jitter = Math.floor(Math.random() * base * 0.5);
  return sleep(base + jitter);
}