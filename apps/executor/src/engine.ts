import {
  ACTION_IDS,
  ActionError,
  PROVIDER_IDS,
  computeDelayMs,
  extractLoopItems,
  findNodeAction,
  getActionDefaults,
  getActionId,
  getNodeDisplayName,
  getNodeOutputHandles,
  httpRequestTiming,
  type ProviderId,
  type WebhookResponsePayload,
  type WorkflowEdge,
  type WorkflowNode,
} from "@n8n/actions"
import { buildAliasIndex, resolveConfigExpressions } from "./expressions"
import type { NodeRunResult, TriggerPayload } from "./types"

const DEFAULT_NODE_TIMEOUT_MS = 30_000
const MAX_HTTP_STEP_TIMEOUT_MS = 180_000
const UPSTREAM_FAILED = "Skipped: a previous step failed"

export type EngineOptions = {
  nodes: WorkflowNode[]
  edges: WorkflowEdge[]
  triggerPayload?: TriggerPayload
  nodeTimeoutMs?: number
  getFetch?: (credentialHeader?: string) => typeof fetch
  resolveCredentials?: (
    node: WorkflowNode,
    provider: ProviderId
  ) => Promise<Record<string, string> | null> | Record<string, string> | null
  onNodeStarted?: (node: WorkflowNode) => Promise<void> | void
  onNodeFinished?: (result: NodeRunResult) => Promise<void> | void
  onWebhookResponse?: (response: WebhookResponsePayload) => Promise<void> | void
}

export type EngineResult = {
  status: "SUCCESS" | "ERROR"
  results: NodeRunResult[]
}

type Outputs = Map<string, unknown>
type Outcome = "activated" | "skipped" | "failed"

type Context = {
  options: EngineOptions
  nodeById: Map<string, WorkflowNode>
  outgoing: Map<string, WorkflowEdge[]>
  names: { id: string; name: string }[]
  // Lifecycle callbacks are only reported for top-level steps; steps inside a
  // loop are reported once, aggregated over all iterations.
  notify: boolean
}

function reachableFrom(
  outgoing: Map<string, WorkflowEdge[]>,
  starts: Iterable<string>,
  exclude = new Set<string>()
): Set<string> {
  const reachable = new Set([...starts].filter((id) => !exclude.has(id)))
  for (const id of reachable) {
    for (const edge of outgoing.get(id) ?? []) {
      if (!exclude.has(edge.target)) reachable.add(edge.target)
    }
  }
  return reachable
}

function result(
  nodeId: string,
  status: NodeRunResult["status"],
  startedAt: Date,
  extra: Partial<NodeRunResult> = {}
): NodeRunResult {
  const completedAt = new Date()
  return {
    nodeId,
    status,
    error: null,
    durationMs: completedAt.getTime() - startedAt.getTime(),
    startedAt,
    completedAt,
    ...extra,
  }
}

const skipped = (nodeId: string, error: string) =>
  result(nodeId, "SKIPPED", new Date(), { error, durationMs: 0 })

export async function executeGraph(
  options: EngineOptions
): Promise<EngineResult> {
  const { nodes, edges } = options
  const trigger = nodes.find(
    (node) => node.data?.provider === PROVIDER_IDS.TRIGGER
  )
  const failAll = (error: string): EngineResult => ({
    status: "ERROR",
    results: nodes.map((node) => skipped(node.id, error)),
  })
  if (!trigger) return failAll("Workflow has no trigger step")
  if (trigger.data?.enabled === false)
    return failAll("Trigger step is disabled")

  const nodeById = new Map(nodes.map((node) => [node.id, node]))
  const outgoing = new Map<string, WorkflowEdge[]>()
  for (const edge of edges) {
    if (!nodeById.has(edge.source) || !nodeById.has(edge.target)) continue
    outgoing.set(edge.source, [...(outgoing.get(edge.source) ?? []), edge])
  }

  const ctx: Context = {
    options,
    nodeById,
    outgoing,
    names: nodes.map((node) => ({
      id: node.id,
      name: getNodeDisplayName(node.data),
    })),
    notify: true,
  }
  const reachable = reachableFrom(outgoing, [trigger.id])
  const sub = await executeScope(ctx, reachable, [trigger.id], new Map())

  return {
    status: sub.hasError ? "ERROR" : "SUCCESS",
    results: [
      ...nodes
        .filter((node) => !reachable.has(node.id))
        .map((node) =>
          skipped(node.id, "Step is not connected to the trigger")
        ),
      ...sub.results,
    ],
  }
}

// Runs the steps in `scope` in dependency order. A step runs once all of its
// incoming edges are resolved and at least one of them was activated.
async function executeScope(
  ctx: Context,
  scope: Set<string>,
  entries: string[],
  initialOutputs: Outputs
): Promise<{ hasError: boolean; results: NodeRunResult[] }> {
  const outputs = new Map(initialOutputs)
  const results: NodeRunResult[] = []
  const handled = new Set<string>()
  const state = new Map(
    [...scope].map((id) => [
      id,
      {
        pending: 0,
        activated: 0,
        failed: 0,
        reason: undefined as string | undefined,
      },
    ])
  )
  for (const id of scope) {
    for (const edge of ctx.outgoing.get(id) ?? []) {
      if (scope.has(edge.target)) state.get(edge.target)!.pending++
    }
  }
  for (const id of entries) {
    state.get(id)!.activated++
  }
  const ready = [...scope].filter((id) => state.get(id)!.pending === 0)
  let hasError = false

  const resolve = (edge: WorkflowEdge, outcome: Outcome, reason?: string) => {
    const target = state.get(edge.target)
    if (!target || handled.has(edge.target)) return
    if (outcome === "activated") target.activated++
    if (outcome === "failed") target.failed++
    if (outcome !== "activated") target.reason ??= reason
    if (--target.pending === 0) ready.push(edge.target)
  }
  const resolveAll = (id: string, outcome: Outcome, reason?: string) => {
    for (const edge of ctx.outgoing.get(id) ?? [])
      resolve(edge, outcome, reason)
  }
  const finish = async (res: NodeRunResult) => {
    results.push(res)
    if (ctx.notify && res.status !== "SKIPPED") {
      await ctx.options.onNodeFinished?.(res)
    }
  }

  while (ready.length > 0) {
    const id = ready.shift()!
    const node = ctx.nodeById.get(id)
    if (!node || handled.has(id)) continue
    handled.add(id)
    const { activated, failed, reason } = state.get(id)!

    if (failed > 0 || activated === 0 || node.data?.enabled === false) {
      const why =
        failed > 0
          ? UPSTREAM_FAILED
          : activated === 0
            ? (reason ?? "Skipped: an upstream step did not run")
            : "Step is disabled"
      results.push(skipped(id, why))
      resolveAll(id, failed > 0 ? "failed" : "skipped", why)
      continue
    }

    if (getActionId(node.data) === ACTION_IDS.LOOP) {
      const loop = await executeLoop(ctx, node, scope, outputs)
      for (const bodyId of loop.bodyNodes) handled.add(bodyId)
      for (const res of loop.results) await finish(res)
      for (const [edge, outcome] of loop.edges) {
        resolve(
          edge,
          outcome,
          outcome === "failed"
            ? "Skipped: loop failed"
            : "Skipped: loop had no items"
        )
      }
      if (loop.hasError) hasError = true
      continue
    }

    const res = await runNode(ctx, node, outputs)
    await finish(res)
    outputs.set(id, res.output)

    if (res.status === "ERROR") {
      hasError = true
      resolveAll(id, "failed", UPSTREAM_FAILED)
      continue
    }

    if (getActionId(node.data) === ACTION_IDS.RESPOND_WEBHOOK && res.output) {
      await ctx.options.onWebhookResponse?.(
        res.output as WebhookResponsePayload
      )
    }

    // Branching steps (Condition, Switch) only activate the chosen handle.
    const handles = getNodeOutputHandles(node.data)
    const branch = (res.output as { branch?: unknown } | undefined)?.branch
    for (const edge of ctx.outgoing.get(id) ?? []) {
      const taken = !handles || (edge.sourceHandle || handles[0]?.id) === branch
      resolve(
        edge,
        taken ? "activated" : "skipped",
        "Skipped: this branch was not taken"
      )
    }
  }

  for (const id of scope) {
    if (handled.has(id)) continue
    hasError = true
    results.push(
      skipped(id, "Workflow contains a cycle or unresolved dependency")
    )
  }

  return { hasError, results }
}

type Iteration = {
  index: number
  status: NodeRunResult["status"]
  input?: unknown
  output?: unknown
  error?: string | null
  durationMs: number
}

// Runs the steps on the loop's "item" branch once per item, then reports each
// body step once with its per-iteration history, and resolves the "done" branch.
async function executeLoop(
  ctx: Context,
  loopNode: WorkflowNode,
  scope: Set<string>,
  outputs: Outputs
) {
  const startedAt = new Date()
  if (ctx.notify) await ctx.options.onNodeStarted?.(loopNode)

  const input = resolveConfigExpressions(
    loopNode.data?.config ?? {},
    buildAliasIndex(ctx.names, outputs)
  )
  const nodeEdges = ctx.outgoing.get(loopNode.id) ?? []
  const itemEdges = nodeEdges.filter((edge) => edge.sourceHandle !== "done")
  const doneEdges = nodeEdges.filter((edge) => edge.sourceHandle === "done")
  const results: NodeRunResult[] = []
  const edges: [WorkflowEdge, Outcome][] = []

  let parsed: ReturnType<typeof extractLoopItems>
  try {
    parsed = extractLoopItems(input)
  } catch (error) {
    results.push(
      result(loopNode.id, "ERROR", startedAt, {
        input,
        error:
          error instanceof Error ? error.message : "Invalid loop configuration",
      })
    )
    return {
      hasError: true,
      results,
      bodyNodes: new Set<string>(),
      edges: nodeEdges.map(
        (edge) => [edge, "failed"] as [WorkflowEdge, Outcome]
      ),
    }
  }
  const { items, continueOnError } = parsed

  const doneReachable = reachableFrom(
    ctx.outgoing,
    doneEdges.map((edge) => edge.target)
  )
  const bodyNodes =
    items.length === 0
      ? new Set<string>()
      : reachableFrom(
          ctx.outgoing,
          itemEdges.map((edge) => edge.target),
          doneReachable
        )
  bodyNodes.delete(loopNode.id)
  const bodyEntries = [...new Set(itemEdges.map((edge) => edge.target))].filter(
    (id) => bodyNodes.has(id)
  )

  const history = new Map([...bodyNodes].map((id) => [id, [] as Iteration[]]))
  const summaries: {
    index: number
    item: unknown
    status: "SUCCESS" | "ERROR"
    outputs: Record<string, unknown>
    error?: string
  }[] = []
  let stopped = false

  for (const [index, item] of items.entries()) {
    const iterationOutputs = new Map(outputs).set(loopNode.id, {
      item,
      index,
      total: items.length,
      isFirst: index === 0,
      isLast: index === items.length - 1,
    })
    const sub =
      bodyNodes.size > 0
        ? await executeScope(
            { ...ctx, notify: false },
            bodyNodes,
            bodyEntries,
            iterationOutputs
          )
        : { hasError: false, results: [] }

    const stepOutputs: Record<string, unknown> = {}
    let error: string | undefined
    for (const step of sub.results) {
      history.get(step.nodeId)?.push({
        index,
        status: step.status,
        input: step.input,
        output: step.output,
        error: step.error,
        durationMs: step.durationMs,
      })
      if (step.status === "SUCCESS") stepOutputs[step.nodeId] = step.output
      if (step.status === "ERROR") error ??= step.error ?? "Step failed"
    }
    summaries.push({
      index,
      item,
      status: sub.hasError ? "ERROR" : "SUCCESS",
      outputs: stepOutputs,
      ...(error && { error }),
    })
    if (sub.hasError && !continueOnError) {
      stopped = true
      break
    }
  }

  for (const [bodyId, entries] of history) {
    const failure = entries.find((entry) => entry.status === "ERROR")
    const status = failure
      ? "ERROR"
      : entries.some((entry) => entry.status === "SUCCESS")
        ? "SUCCESS"
        : "SKIPPED"
    results.push(
      result(bodyId, status, startedAt, {
        input: {
          iterations: entries.map(({ index, input }) => ({ index, input })),
        },
        output: { count: entries.length, iterations: entries },
        error: failure
          ? `Failed on item #${failure.index + 1}: ${failure.error ?? "Step failed"}`
          : status === "SKIPPED"
            ? (entries[0]?.error ?? "Skipped in all iterations")
            : null,
        durationMs: entries.reduce((sum, entry) => sum + entry.durationMs, 0),
      })
    )
    for (const edge of ctx.outgoing.get(bodyId) ?? []) {
      if (!bodyNodes.has(edge.target) && scope.has(edge.target)) {
        edges.push([edge, stopped ? "failed" : "activated"])
      }
    }
  }

  const failed = summaries.filter((entry) => entry.status === "ERROR").length
  const output = {
    count: items.length,
    succeeded: summaries.length - failed,
    failed,
    results: summaries,
  }
  outputs.set(loopNode.id, output)
  results.push(
    result(loopNode.id, stopped ? "ERROR" : "SUCCESS", startedAt, {
      input,
      output,
      ...(stopped && {
        error: `Loop stopped after item #${summaries.length} failed`,
      }),
    })
  )
  // An item edge can join the done branch directly. It still needs to be
  // resolved in the outer scope, but only the done path can activate it.
  for (const edge of itemEdges) {
    if (!bodyNodes.has(edge.target)) edges.push([edge, "skipped"])
  }
  for (const edge of doneEdges)
    edges.push([edge, stopped ? "failed" : "activated"])

  return { hasError: stopped, results, bodyNodes, edges }
}

// HTTP retries and delays legitimately outlast the default step timeout.
function stepTimeoutMs(
  actionId: string | undefined,
  input: Record<string, unknown>,
  base: number
): number {
  if (actionId === ACTION_IDS.DELAY) {
    try {
      return computeDelayMs(input) + base
    } catch {
      return base
    }
  }
  if (actionId === ACTION_IDS.HTTP_REQUEST) {
    const { retries, timeoutMs } = httpRequestTiming(input)
    if (input.timeoutMs === undefined && retries === 0) return base
    return Math.min(
      Math.max(base, (timeoutMs + 1_500) * (retries + 1)),
      MAX_HTTP_STEP_TIMEOUT_MS
    )
  }
  return base
}

async function runNode(
  ctx: Context,
  node: WorkflowNode,
  outputs: Outputs
): Promise<NodeRunResult> {
  const startedAt = new Date()
  if (ctx.notify) await ctx.options.onNodeStarted?.(node)

  const config = node.data?.config ?? {}
  const fail = (input: unknown, error: string, output?: unknown) =>
    result(node.id, "ERROR", startedAt, { input, error, output })

  const action = findNodeAction(node.data)
  if (!action) return fail({ config }, "This step uses an unknown action")

  const input = resolveConfigExpressions(
    { ...getActionDefaults(node.data?.provider, action.id), ...config },
    buildAliasIndex(ctx.names, outputs),
    action.config
  )
  if (node.data?.provider === PROVIDER_IDS.TRIGGER) {
    input.payload = ctx.options.triggerPayload
  }

  let credentials: Record<string, string> = {}
  const credentialId =
    typeof config.credentialId === "string" ? config.credentialId.trim() : ""
  if (action.credential && !credentialId && action.credential.required) {
    return fail(
      input,
      "Missing required credential. Select a credential in the step settings."
    )
  }
  if (action.credential && credentialId) {
    let resolved: Record<string, string> | null | undefined
    try {
      resolved = await ctx.options.resolveCredentials?.(
        node,
        action.credential.provider
      )
    } catch {
      return fail(input, "Failed to decrypt step credentials")
    }
    if (!resolved || Object.keys(resolved).length === 0) {
      return fail(
        input,
        "Selected credential was not found or has no values configured."
      )
    }
    credentials = resolved
  }

  const timeoutMs = stepTimeoutMs(
    action.id,
    action.id === ACTION_IDS.HTTP_REQUEST ? config : input,
    ctx.options.nodeTimeoutMs || DEFAULT_NODE_TIMEOUT_MS
  )
  const controller = new AbortController()
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    const output = await Promise.race([
      action.run(input, {
        credentials,
        fetch: ctx.options.getFetch?.(
          credentials.authType === "header" ? credentials.headerName : undefined
        ),
        signal: controller.signal,
      }),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          controller.abort()
          reject(new Error(`Step timed out after ${timeoutMs}ms`))
        }, timeoutMs)
      }),
    ])
    return result(node.id, "SUCCESS", startedAt, { input, output })
  } catch (error) {
    return fail(
      input,
      error instanceof Error ? error.message : "Step execution failed",
      error instanceof ActionError ? error.output : undefined
    )
  } finally {
    clearTimeout(timer)
  }
}
