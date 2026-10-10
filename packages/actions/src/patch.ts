import {
  findAction,
  findNodeAction,
  getActionDefaults,
  getActionId,
  getNodeDisplayName,
  getNodeOutputHandles,
} from "./index"
import {
  PROVIDER_IDS,
  type ProviderId,
  type WorkflowEdge,
  type WorkflowNode,
  type WorkflowNodeData,
} from "./types"

export const NODE_WIDTH = 240
export const NODE_HEIGHT = 116
export const NODE_PITCH = NODE_WIDTH + 80
const ROW_GAP = 56
const BASE_X = 100
const BASE_Y = 200

export function getNodeHeight(data: WorkflowNodeData | undefined): number {
  const handles = getNodeOutputHandles(data)
  return handles ? Math.max(NODE_HEIGHT, 56 + handles.length * 28) : NODE_HEIGHT
}

// Moves the desired position down until it no longer overlaps another step.
export function findFreePosition(
  nodes: { position: { x: number; y: number } }[],
  desired: { x: number; y: number }
) {
  const position = { ...desired }
  while (
    nodes.some(
      ({ position: p }) =>
        Math.abs(p.x - position.x) < NODE_WIDTH + 32 &&
        Math.abs(p.y - position.y) < NODE_HEIGHT + 20
    )
  ) {
    position.y += NODE_HEIGHT + 48
  }
  return position
}

// The requested output handle when valid, else the first unused one.
export function pickSourceHandle(
  source: WorkflowNode,
  edges: WorkflowEdge[],
  requested?: string | null
): string | undefined {
  const handles = getNodeOutputHandles(source.data)
  if (!handles?.length) return undefined
  if (requested && handles.some((handle) => handle.id === requested)) {
    return requested
  }
  const used = new Set(
    edges.filter((edge) => edge.source === source.id).map((e) => e.sourceHandle)
  )
  return (handles.find((handle) => !used.has(handle.id)) ?? handles[0]!).id
}

type PatchedWorkflowNode = {
  id: string
  type: "action"
  position: { x: number; y: number }
  data: WorkflowNodeData
  selected?: boolean
}

type PatchedWorkflowEdge = {
  id: string
  source: string
  target: string
  sourceHandle?: string
  type: "edge"
}

export type WorkflowPatchOp = {
  op: "updateNode" | "addNode" | "removeNode" | "addEdge" | "removeEdge"
  id?: string | null
  label?: string | null
  description?: string | null
  enabled?: boolean | null
  provider?: ProviderId | null
  config?: Record<string, unknown> | null
  afterNodeId?: string | null
  beforeNodeId?: string | null
  source?: string | null
  target?: string | null
  sourceHandle?: string | null
  reconnect?: boolean | null
}

export type WorkflowDraftPayload = {
  summary?: string | null
  mode: "patch" | "replace"
  ops?: WorkflowPatchOp[] | null
  nodes?: WorkflowNode[] | null
  edges?: WorkflowEdge[] | null
}

type ApplyPatchOptions = {
  /** Fallback credential per provider, e.g. the first one saved in the project. */
  defaultCredentials?: Partial<Record<ProviderId, string>>
}

function cleanRef(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim() : undefined
}

function clampText(value: string | null | undefined, max: number) {
  return typeof value === "string" ? value.trim().slice(0, max) : undefined
}

function withoutCredential(config: Record<string, unknown> | null | undefined) {
  const { credentialId: _removed, ...rest } = config ?? {}
  return rest
}

function nextUniqueId(existing: ReadonlySet<string>, base: string): string {
  if (!existing.has(base)) return base
  let index = 2
  while (existing.has(`${base}-${index}`)) index++
  return `${base}-${index}`
}

function findNodeIndex(nodes: PatchedWorkflowNode[], ref: unknown): number {
  const target = cleanRef(ref)
  if (!target) return -1
  const byId = nodes.findIndex((node) => node.id === target)
  if (byId !== -1) return byId
  // The model sometimes refers to steps by label; accept unambiguous matches.
  const lower = target.toLowerCase()
  const matches = nodes.flatMap((node, index) =>
    getNodeDisplayName(node.data).toLowerCase() === lower ? [index] : []
  )
  return matches.length === 1 ? matches[0]! : -1
}

function addUniqueEdge(
  edges: PatchedWorkflowEdge[],
  nodes: PatchedWorkflowNode[],
  params: {
    id?: string | null
    source: string
    target: string
    sourceHandle?: string | null
  }
) {
  const { source, target } = params
  const sourceNode = nodes.find((node) => node.id === source)
  const targetNode = nodes.find((node) => node.id === target)
  if (!sourceNode || !targetNode || source === target) return
  if (targetNode.data.provider === PROVIDER_IDS.TRIGGER) return

  const sourceHandle = pickSourceHandle(
    sourceNode,
    edges,
    cleanRef(params.sourceHandle)
  )
  if (
    edges.some(
      (edge) =>
        edge.source === source &&
        edge.target === target &&
        edge.sourceHandle === sourceHandle
    )
  ) {
    return
  }

  edges.push({
    id: nextUniqueId(
      new Set(edges.map((edge) => edge.id)),
      cleanRef(params.id) ??
        `edge-${source}${sourceHandle ? `-${sourceHandle}` : ""}-${target}`
    ),
    source,
    target,
    ...(sourceHandle ? { sourceHandle } : {}),
    type: "edge",
  })
}

// Drops edges from output handles the node no longer has.
function cleanOutgoingHandles(
  edges: PatchedWorkflowEdge[],
  node: PatchedWorkflowNode
): PatchedWorkflowEdge[] {
  const handles = getNodeOutputHandles(node.data)
  const valid = new Set(handles?.map((handle) => handle.id))
  return edges.flatMap((edge) => {
    if (edge.source !== node.id || !edge.sourceHandle) return [edge]
    if (!handles) {
      const { sourceHandle: _removed, ...rest } = edge
      return [rest]
    }
    return valid.has(edge.sourceHandle) ? [edge] : []
  })
}

/**
 * Clean left-to-right layered auto-layout:
 * - Roots / triggers start at column 0; downstream steps sit at max(parent.col) + 1.
 * - Sibling branches follow parent output handle order (true above false, case order, item above done).
 * - Multi-branch columns center vertically around their parents' midpoint with zero overlaps.
 */
export function layoutWorkflowNodes<
  TNode extends WorkflowNode & { position?: { x: number; y: number } },
>(
  nodes: TNode[],
  edges: WorkflowEdge[]
): (TNode & { position: { x: number; y: number } })[] {
  if (nodes.length === 0) return []

  const byId = new Map(nodes.map((node) => [node.id, node]))
  const incoming = new Map<string, WorkflowEdge[]>(
    nodes.map((node) => [node.id, []])
  )
  const outgoing = new Map<string, WorkflowEdge[]>(
    nodes.map((node) => [node.id, []])
  )

  for (const edge of edges) {
    if (
      edge.source === edge.target ||
      !byId.has(edge.source) ||
      !byId.has(edge.target)
    ) {
      continue
    }
    incoming.get(edge.target)!.push(edge)
    outgoing.get(edge.source)!.push(edge)
  }

  // Compute longest-path column per node, safely guarding against cycles.
  const col = new Map<string, number>()
  const visiting = new Set<string>()
  function computeCol(id: string): number {
    const cached = col.get(id)
    if (cached !== undefined) return cached
    if (visiting.has(id)) return 0
    visiting.add(id)
    const node = byId.get(id)!
    const parents = incoming.get(id) ?? []
    let rank = 0
    if (node.data?.provider !== PROVIDER_IDS.TRIGGER && parents.length > 0) {
      for (const edge of parents) {
        rank = Math.max(rank, computeCol(edge.source) + 1)
      }
    }
    visiting.delete(id)
    col.set(id, rank)
    return rank
  }
  for (const node of nodes) computeCol(node.id)

  const handleRankOf = (edge: WorkflowEdge): number => {
    const parent = byId.get(edge.source)
    const handles = getNodeOutputHandles(parent?.data)
    if (!handles || !edge.sourceHandle) return 0
    const idx = handles.findIndex((h) => h.id === edge.sourceHandle)
    return idx === -1 ? handles.length : idx
  }

  const columns = new Map<number, TNode[]>()
  for (const node of nodes) {
    const c = col.get(node.id) ?? 0
    const list = columns.get(c)
    if (list) list.push(node)
    else columns.set(c, [node])
  }

  const placedY = new Map<string, number>()
  const originalOrder = new Map(nodes.map((node, index) => [node.id, index]))
  const sortedCols = Array.from(columns.keys()).sort((a, b) => a - b)

  for (const c of sortedCols) {
    const group = columns.get(c)!

    const scored = group.map((node) => {
      const parents = (incoming.get(node.id) ?? []).filter((e) =>
        placedY.has(e.source)
      )
      const isTrigger = node.data?.provider === PROVIDER_IDS.TRIGGER
      let desiredY = BASE_Y
      let handleRank = 0
      if (parents.length > 0) {
        desiredY =
          parents.reduce((sum, e) => sum + placedY.get(e.source)!, 0) /
          parents.length
        handleRank = Math.min(...parents.map(handleRankOf))
      } else if (!isTrigger && c === 0) {
        desiredY =
          BASE_Y + (originalOrder.get(node.id) ?? 0) * (NODE_HEIGHT + ROW_GAP)
      }
      return {
        node,
        isTrigger,
        desiredY,
        handleRank,
        origY: node.position?.y ?? 0,
        origIdx: originalOrder.get(node.id) ?? 0,
      }
    })

    scored.sort((a, b) => {
      if (a.isTrigger !== b.isTrigger) return a.isTrigger ? -1 : 1
      if (Math.abs(a.desiredY - b.desiredY) > 1) return a.desiredY - b.desiredY
      if (a.handleRank !== b.handleRank) return a.handleRank - b.handleRank
      if (Math.abs(a.origY - b.origY) > 1) return a.origY - b.origY
      return a.origIdx - b.origIdx
    })

    // Pass 1: enforce minimum vertical separation based on each node's actual height.
    const ys = scored.map((item) => item.desiredY)
    const heights = scored.map((item) => getNodeHeight(item.node.data))
    for (let i = 1; i < ys.length; i++) {
      const minY = ys[i - 1]! + heights[i - 1]! + ROW_GAP
      if (ys[i]! < minY) {
        ys[i] = minY
      }
    }

    // Pass 2: re-center connected siblings around their parents' average y.
    const hasAnchored = scored.some((item) => item.isTrigger || c > 0)
    if (hasAnchored && ys.length > 1) {
      const targetAvg =
        scored.reduce((sum, item) => sum + item.desiredY, 0) / scored.length
      const actualAvg = ys.reduce((sum, y) => sum + y, 0) / ys.length
      const shift = Math.round(targetAvg - actualAvg)
      for (let i = 0; i < ys.length; i++) {
        ys[i] = ys[i]! + shift
      }
    }

    scored.forEach((item, index) => {
      placedY.set(item.node.id, Math.round(ys[index]!))
    })
  }

  // Keep the layout cleanly in positive canvas coordinates.
  const minY = Math.min(...Array.from(placedY.values()))
  const yOffset = minY < 80 ? 80 - minY : 0

  return nodes.map((node) => ({
    ...node,
    position: {
      x: BASE_X + (col.get(node.id) ?? 0) * NODE_PITCH,
      y: (placedY.get(node.id) ?? BASE_Y) + yOffset,
    },
  }))
}

export function isCompletePatchOp(
  op: Partial<WorkflowPatchOp> | undefined
): op is WorkflowPatchOp {
  if (!op || typeof op.op !== "string") return false
  switch (op.op) {
    case "updateNode":
      return Boolean(
        cleanRef(op.id) &&
        (op.label != null ||
          op.description != null ||
          op.enabled != null ||
          op.provider != null ||
          (op.config && Object.keys(op.config).length > 0))
      )
    case "addNode":
      return Boolean(
        cleanRef(op.id) &&
        op.provider &&
        typeof op.config?.actionId === "string" &&
        op.config.actionId.length > 0 &&
        findAction(op.provider, op.config.actionId)
      )
    case "removeNode":
      return Boolean(cleanRef(op.id))
    case "addEdge":
      return Boolean(cleanRef(op.source) && cleanRef(op.target))
    case "removeEdge":
      return Boolean(
        cleanRef(op.id) || (cleanRef(op.source) && cleanRef(op.target))
      )
    default:
      return false
  }
}

// Credentials are never chosen by the model: a step keeps the credential it
// had, otherwise a required one reuses the workflow's or the project's default.
function credentialResolver(
  nodes: WorkflowNode[],
  defaults: Partial<Record<ProviderId, string>> = {}
) {
  const byNode = new Map<string, { provider: ProviderId; id: string }>()
  const byProvider = { ...defaults }
  for (const node of [...nodes].reverse()) {
    const id = cleanRef(node.data?.config?.credentialId)
    const provider = findNodeAction(node.data)?.credential?.provider
    if (!id || !provider) continue
    byNode.set(node.id, { provider, id })
    byProvider[provider] = id
  }

  return (nodeId: string, data: WorkflowNodeData) => {
    const requirement = findNodeAction(data)?.credential
    if (!requirement) return undefined
    const own = byNode.get(nodeId)
    if (own?.provider === requirement.provider) return own.id
    return requirement.required
      ? cleanRef(byProvider[requirement.provider])
      : undefined
  }
}

export function applyWorkflowPatch(
  baseNodes: (WorkflowNode & { selected?: boolean })[],
  baseEdges: WorkflowEdge[],
  draft: WorkflowDraftPayload,
  options: ApplyPatchOptions = {}
): {
  nodes: PatchedWorkflowNode[]
  edges: PatchedWorkflowEdge[]
  structureChanged: boolean
  appliedOps: number
} {
  const resolveCredential = credentialResolver(
    baseNodes,
    options.defaultCredentials
  )

  const buildData = (
    nodeId: string,
    provider: ProviderId | undefined,
    config: Record<string, unknown>,
    fields: Pick<WorkflowPatchOp, "label" | "description" | "enabled">,
    current: WorkflowNodeData = {}
  ): WorkflowNodeData => {
    const label = clampText(fields.label, 100)
    const description = clampText(fields.description, 500)
    const data: WorkflowNodeData = {
      ...current,
      ...(label !== undefined && { label }),
      ...(description !== undefined && { description }),
      ...(typeof fields.enabled === "boolean" && { enabled: fields.enabled }),
      ...(provider && { provider }),
      config: withoutCredential(config),
    }
    if (provider === PROVIDER_IDS.TRIGGER) delete data.enabled
    const credentialId = resolveCredential(nodeId, data)
    if (credentialId) data.config = { ...data.config, credentialId }
    return data
  }

  const newConfig = (
    provider: ProviderId | undefined,
    config: Record<string, unknown> | null | undefined
  ) => {
    const actionId = cleanRef(config?.actionId)
    return {
      ...(provider && actionId ? getActionDefaults(provider, actionId) : {}),
      ...config,
      ...(actionId && { actionId }),
    }
  }

  if (draft.mode === "replace") {
    const ids = new Set<string>()
    const idMap = new Map<string, string>()
    const nodes: PatchedWorkflowNode[] = (draft.nodes ?? []).map(
      (node, index) => {
        const rawId = cleanRef(node.id) ?? `step-${index + 1}`
        const id = nextUniqueId(ids, rawId)
        ids.add(id)
        if (!idMap.has(rawId)) idMap.set(rawId, id)
        const provider = node.data?.provider
        return {
          id,
          type: "action",
          position: { x: 0, y: 0 },
          data: buildData(
            id,
            provider,
            newConfig(provider, node.data?.config),
            node.data ?? {}
          ),
        }
      }
    )

    const edges: PatchedWorkflowEdge[] = []
    for (const edge of draft.edges ?? []) {
      const source = cleanRef(edge.source)
      const target = cleanRef(edge.target)
      if (!source || !target) continue
      addUniqueEdge(edges, nodes, {
        id: edge.id,
        source: idMap.get(source) ?? source,
        target: idMap.get(target) ?? target,
        sourceHandle: edge.sourceHandle,
      })
    }

    return {
      nodes: layoutWorkflowNodes(nodes, edges),
      edges,
      structureChanged: true,
      appliedOps: nodes.length,
    }
  }

  let nodes: PatchedWorkflowNode[] = baseNodes.map((node) => ({
    id: node.id,
    type: "action",
    position: {
      x: Number(node.position?.x) || 0,
      y: Number(node.position?.y) || 0,
    },
    data: { ...node.data, config: { ...node.data?.config } },
    ...(node.selected && { selected: true }),
  }))
  let edges: PatchedWorkflowEdge[] = baseEdges.map((edge) => ({
    id: edge.id,
    source: edge.source,
    target: edge.target,
    ...(edge.sourceHandle && { sourceHandle: edge.sourceHandle }),
    type: "edge",
  }))
  let structureChanged = false
  let appliedOps = 0

  for (const op of draft.ops ?? []) {
    switch (op.op) {
      case "updateNode": {
        const index = findNodeIndex(nodes, op.id)
        if (index === -1) break
        const current = nodes[index]!
        const provider = op.provider ?? current.data.provider
        const actionId =
          cleanRef(op.config?.actionId) ?? getActionId(current.data)
        const actionChanged =
          provider !== current.data.provider ||
          actionId !== getActionId(current.data)
        const config = actionChanged
          ? newConfig(provider, { ...op.config, actionId })
          : { ...current.data.config, ...op.config }

        const updated = {
          ...current,
          data: buildData(current.id, provider, config, op, current.data),
        }
        nodes[index] = updated
        if (provider === PROVIDER_IDS.TRIGGER) {
          edges = edges.filter((edge) => edge.target !== updated.id)
        }
        edges = cleanOutgoingHandles(edges, updated)
        appliedOps++
        break
      }

      case "addNode": {
        const action = findAction(
          op.provider ?? undefined,
          cleanRef(op.config?.actionId)
        )
        if (!op.provider || !action) break

        const id = nextUniqueId(
          new Set(nodes.map((node) => node.id)),
          cleanRef(op.id) ?? `${action.id}-1`
        )
        const after = nodes[findNodeIndex(nodes, op.afterNodeId)]
        const before = nodes[findNodeIndex(nodes, op.beforeNodeId)]
        nodes.push({
          id,
          type: "action",
          position: { x: 0, y: 0 },
          data: buildData(id, op.provider, newConfig(op.provider, op.config), {
            ...op,
            label: op.label || action.label,
          }),
        })

        const sourceHandle = cleanRef(op.sourceHandle)
        if (after && before) {
          const direct = edges.find(
            (edge) =>
              edge.source === after.id &&
              edge.target === before.id &&
              (!sourceHandle || edge.sourceHandle === sourceHandle)
          )
          edges = edges.filter((edge) => edge !== direct)
          addUniqueEdge(edges, nodes, {
            source: after.id,
            target: id,
            sourceHandle: sourceHandle ?? direct?.sourceHandle,
          })
          addUniqueEdge(edges, nodes, { source: id, target: before.id })
        } else if (after) {
          addUniqueEdge(edges, nodes, {
            source: after.id,
            target: id,
            sourceHandle,
          })
        } else if (before) {
          addUniqueEdge(edges, nodes, { source: id, target: before.id })
        } else if (op.provider === PROVIDER_IDS.TRIGGER) {
          const roots = nodes.filter(
            (node) =>
              node.id !== id && !edges.some((edge) => edge.target === node.id)
          )
          if (roots.length === 1) {
            addUniqueEdge(edges, nodes, { source: id, target: roots[0]!.id })
          }
        }
        structureChanged = true
        appliedOps++
        break
      }

      case "removeNode": {
        const target = nodes[findNodeIndex(nodes, op.id)]
        if (!target) break
        const incoming = edges.filter((edge) => edge.target === target.id)
        const outgoing = edges.filter((edge) => edge.source === target.id)
        nodes = nodes.filter((node) => node !== target)
        edges = edges.filter(
          (edge) => edge.source !== target.id && edge.target !== target.id
        )
        if (op.reconnect ?? true) {
          for (const inEdge of incoming) {
            for (const outEdge of outgoing) {
              addUniqueEdge(edges, nodes, {
                source: inEdge.source,
                target: outEdge.target,
                sourceHandle: inEdge.sourceHandle,
              })
            }
          }
        }
        structureChanged = true
        appliedOps++
        break
      }

      case "addEdge": {
        const source = nodes[findNodeIndex(nodes, op.source)]
        const target = nodes[findNodeIndex(nodes, op.target)]
        if (!source || !target) break
        addUniqueEdge(edges, nodes, {
          id: op.id,
          source: source.id,
          target: target.id,
          sourceHandle: op.sourceHandle,
        })
        structureChanged = true
        appliedOps++
        break
      }

      case "removeEdge": {
        const before = edges.length
        const edgeId = cleanRef(op.id)
        const source = nodes[findNodeIndex(nodes, op.source)]
        const target = nodes[findNodeIndex(nodes, op.target)]
        const sourceHandle = cleanRef(op.sourceHandle)
        edges = edges.filter((edge) =>
          edgeId
            ? edge.id !== edgeId
            : !(
                source &&
                target &&
                edge.source === source.id &&
                edge.target === target.id &&
                (!sourceHandle || edge.sourceHandle === sourceHandle)
              )
        )
        if (edges.length !== before) {
          structureChanged = true
          appliedOps++
        }
        break
      }
    }
  }

  return {
    // Structural edits are re-laid out so AI changes always land tidy.
    nodes: structureChanged ? layoutWorkflowNodes(nodes, edges) : nodes,
    edges,
    structureChanged,
    appliedOps,
  }
}
