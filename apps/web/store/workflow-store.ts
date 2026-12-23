import type { EdgeChange, NodeChange } from "@xyflow/react"
import { applyEdgeChanges, applyNodeChanges } from "@xyflow/react"
import { atom, type Getter, type Setter } from "jotai"
import { toast } from "sonner"
import {
  ACTION_IDS,
  findAction,
  findNodeAction,
  getActionDefaults,
  getActionId,
  getNodeDisplayName,
  getNodeOutputHandles,
  getWorkflowProblems,
  layoutWorkflowNodes,
  PROVIDER_IDS,
  type ActionId,
  type ProviderId,
} from "@n8n/actions"
import { api, type CredentialItem } from "@/lib/api-client"
import type {
  WorkflowEdge,
  WorkflowNode,
  WorkflowNodeData,
} from "@/lib/workflow"

export type EditorTab = "editor" | "runs"

export const workflowIdAtom = atom("")
export const projectIdAtom = atom("")
// The project's credentials; null until loaded.
export const credentialsAtom = atom<CredentialItem[] | null>(null)
export const nodesAtom = atom<WorkflowNode[]>([])
export const edgesAtom = atom<WorkflowEdge[]>([])
export const tabAtom = atom<EditorTab>("editor")
export const activeRunIdAtom = atom<number | null>(null)
// Streaming drafts are visual only until the complete graph passes validation.
export const previewAtom = atom<HistoryState | null>(null)
export const isGeneratingAtom = atom((get) => get(previewAtom) !== null)
export const aiEnabledAtom = atom(false)
export const aiPromptOpenAtom = atom(false)
export const inspectorOpenAtom = atom(false)
export const hasUnsavedChangesAtom = atom(false)
export const saveErrorAtom = atom<string | null>(null)

export const switchTabAtom = atom(
  null,
  (get, set, target: EditorTab | { tab: EditorTab; runId?: number | null }) => {
    const tab = typeof target === "string" ? target : target.tab
    const runId = typeof target === "string" ? undefined : target.runId
    set(tabAtom, tab)
    if (runId !== undefined) set(activeRunIdAtom, runId)

    const search = new URLSearchParams({ tab })
    const nextRun = tab === "runs" ? (runId ?? get(activeRunIdAtom)) : null
    if (nextRun) search.set("run", String(nextRun))
    window.history.replaceState(
      null,
      "",
      `/workflows/${get(workflowIdAtom)}?${search}`
    )
  }
)

export const selectedNodesAtom = atom((get) =>
  get(nodesAtom).filter((node) => node.selected)
)

export const inspectorVisibleAtom = atom(
  (get) =>
    !get(isGeneratingAtom) &&
    get(inspectorOpenAtom) &&
    get(selectedNodesAtom).length > 0
)

export const triggerAtom = atom((get) =>
  get(nodesAtom).find((node) => node.data.provider === PROVIDER_IDS.TRIGGER)
)

export const hasWebhookTriggerAtom = atom(
  (get) => getActionId(get(triggerAtom)?.data) === ACTION_IDS.WEBHOOK
)

// The newest credential of each provider, used when a step needs one.
export const defaultCredentialsAtom = atom((get) => {
  const defaults: Partial<Record<ProviderId, string>> = {}
  for (const credential of get(credentialsAtom) ?? []) {
    defaults[credential.provider] ??= credential.id
  }
  return defaults
})

const credentialsByIdAtom = atom((get) => {
  const credentials = get(credentialsAtom)
  return credentials
    ? new Map(credentials.map((item) => [item.id, item.provider]))
    : undefined
})

// Live validation, shown on the canvas and enforced before running.
export const problemsAtom = atom((get) =>
  getWorkflowProblems(get(nodesAtom), get(edgesAtom), get(credentialsByIdAtom))
)

// ---------------------------------------------------------------------------
// History (scoped per Jotai Provider)
// ---------------------------------------------------------------------------

type HistoryState = { nodes: WorkflowNode[]; edges: WorkflowEdge[] }
const historyAtom = atom<HistoryState[]>([])
const futureAtom = atom<HistoryState[]>([])
const lastHistoryAtom = atom({ key: "", at: 0 })
const isDraggingAtom = atom(false)

const MAX_HISTORY = 50
const COALESCE_MS = 1000

// Consecutive edits to the same field collapse into one undo step.
function saveHistory(get: Getter, set: Setter, coalesceKey?: string) {
  const now = Date.now()
  const last = get(lastHistoryAtom)
  if (coalesceKey && last.key === coalesceKey && now - last.at < COALESCE_MS) {
    set(lastHistoryAtom, { key: coalesceKey, at: now })
    return
  }
  set(lastHistoryAtom, { key: coalesceKey ?? "", at: now })

  const next = [
    ...get(historyAtom),
    { nodes: get(nodesAtom), edges: get(edgesAtom) },
  ]
  if (next.length > MAX_HISTORY) next.shift()
  set(historyAtom, next)
  set(futureAtom, [])
}

// ---------------------------------------------------------------------------
// Saving (scoped per Jotai Provider)
// ---------------------------------------------------------------------------

type AutosaveOptions = { immediate?: boolean; throwOnError?: boolean }
type SaveRuntime = {
  timeout: ReturnType<typeof setTimeout> | null
  latestRequest: number
  queue: Promise<void>
}

const saveRuntimeAtom = atom<SaveRuntime | null>(null)

function getSaveRuntime(get: Getter, set: Setter): SaveRuntime {
  let runtime = get(saveRuntimeAtom)
  if (!runtime) {
    runtime = { timeout: null, latestRequest: 0, queue: Promise.resolve() }
    set(saveRuntimeAtom, runtime)
  }
  return runtime
}

// React Flow adds view state (selected, measured, dragging) that is not part
// of the workflow definition.
function serializeGraph(nodes: WorkflowNode[], edges: WorkflowEdge[]) {
  return {
    nodes: nodes.map(({ id, type, position, data }) => ({
      id,
      type,
      position,
      data,
    })) as WorkflowNode[],
    edges: edges.map(({ id, source, target, sourceHandle, targetHandle }) => ({
      id,
      source,
      target,
      ...(sourceHandle ? { sourceHandle } : {}),
      ...(targetHandle ? { targetHandle } : {}),
      type: "edge",
    })) as WorkflowEdge[],
  }
}

export const autosaveAtom = atom(null, (get, set, opts?: AutosaveOptions) => {
  const runtime = getSaveRuntime(get, set)

  // A new edit supersedes earlier requests even during the debounce window.
  const requestId = ++runtime.latestRequest
  const save = async () => {
    const id = get(workflowIdAtom)
    const graph = serializeGraph(get(nodesAtom), get(edgesAtom))

    const request = runtime.queue.then(() =>
      api.workflows.update(id, graph).then(() => undefined)
    )
    runtime.queue = request.catch(() => undefined)

    try {
      await request
    } catch (error) {
      if (requestId === runtime.latestRequest) {
        set(
          saveErrorAtom,
          error instanceof Error ? error.message : "Could not save"
        )
      }
      throw error
    }

    if (requestId === runtime.latestRequest) {
      set(hasUnsavedChangesAtom, false)
      set(saveErrorAtom, null)
    }
  }

  if (runtime.timeout) {
    clearTimeout(runtime.timeout)
    runtime.timeout = null
  }

  if (opts?.immediate) {
    const request = save()
    return opts.throwOnError ? request : request.catch(() => undefined)
  }

  runtime.timeout = setTimeout(() => {
    runtime.timeout = null
    save().catch(() => undefined)
  }, 1000)
})

export const flushAutosaveAtom = atom(null, (get, set) => {
  if (get(saveRuntimeAtom)?.timeout) {
    return set(autosaveAtom, { immediate: true })
  }
})

function markDirty(set: Setter) {
  set(hasUnsavedChangesAtom, true)
  set(autosaveAtom)
}

// ---------------------------------------------------------------------------
// Canvas changes
// ---------------------------------------------------------------------------

export const onNodesChangeAtom = atom(
  null,
  (get, set, changes: NodeChange[]) => {
    // React Flow hides new nodes until the controlled graph records their size.
    const preview = get(previewAtom)
    if (preview) {
      const sizes = changes.filter((change) => change.type === "dimensions")
      if (sizes.length) {
        set(previewAtom, {
          ...preview,
          nodes: applyNodeChanges(sizes, preview.nodes),
        })
      }
      return
    }

    const removed = changes.flatMap((c) => (c.type === "remove" ? [c.id] : []))
    const dragging = changes.some(
      (c) => c.type === "position" && c.dragging === true
    )
    const dropped = changes.some(
      (c) => c.type === "position" && c.dragging === false
    )
    const nonDragPosition = changes.some(
      (c) => c.type === "position" && c.dragging === undefined
    )

    if (dragging && !get(isDraggingAtom)) {
      saveHistory(get, set)
      set(isDraggingAtom, true)
    } else if (removed.length > 0 || nonDragPosition) {
      saveHistory(get, set)
    }

    set(nodesAtom, applyNodeChanges(changes, get(nodesAtom)) as WorkflowNode[])

    if (dropped) set(isDraggingAtom, false)
    if (removed.length > 0) set(inspectorOpenAtom, false)
    if (removed.length > 0 || dropped || nonDragPosition) {
      markDirty(set)
    }
  }
)

export const onEdgesChangeAtom = atom(
  null,
  (get, set, changes: EdgeChange[]) => {
    const hasRemove = changes.some((c) => c.type === "remove")
    if (hasRemove) saveHistory(get, set)
    set(edgesAtom, applyEdgeChanges(changes, get(edgesAtom)))
    if (hasRemove) markDirty(set)
  }
)

export const addEdgeAtom = atom(null, (get, set, edge: WorkflowEdge) => {
  saveHistory(get, set)
  set(edgesAtom, [...get(edgesAtom), edge])
  markDirty(set)
})

export const deleteEdgeAtom = atom(null, (get, set, edgeId: string) => {
  saveHistory(get, set)
  set(
    edgesAtom,
    get(edgesAtom).filter((edge) => edge.id !== edgeId)
  )
  markDirty(set)
})

export function getDefaultNodeLabel(
  nodes: WorkflowNode[],
  provider: ProviderId,
  actionId: ActionId,
  excludeId?: string
): string {
  const base = findAction(provider, actionId)?.label ?? "Step"
  const taken = new Set(
    nodes
      .filter((n) => n.id !== excludeId)
      .map((n) => getNodeDisplayName(n.data).toLowerCase())
      .filter(Boolean)
  )
  if (!taken.has(base.toLowerCase())) return base
  let index = 2
  while (taken.has(`${base} ${index}`.toLowerCase())) index++
  return `${base} ${index}`
}

// A required credential defaults to one the workflow already uses, else the
// project's newest credential for that provider.
function defaultCredentialId(
  get: Getter,
  provider?: ProviderId,
  actionId?: string
): string | undefined {
  const requirement = findAction(provider, actionId)?.credential
  if (!requirement?.required) return undefined
  const inUse = get(nodesAtom).find(
    (node) =>
      typeof node.data.config?.credentialId === "string" &&
      node.data.config.credentialId &&
      findNodeAction(node.data)?.credential?.provider === requirement.provider
  )
  return (
    (inUse?.data.config?.credentialId as string | undefined) ??
    get(defaultCredentialsAtom)[requirement.provider]
  )
}

export const addNodeAtom = atom(
  null,
  (get, set, { node, edge }: { node: WorkflowNode; edge?: WorkflowEdge }) => {
    if (node.data.provider === PROVIDER_IDS.TRIGGER && get(triggerAtom)) return
    const credentialId =
      node.data.config?.credentialId ??
      defaultCredentialId(get, node.data.provider, getActionId(node.data))
    saveHistory(get, set)
    set(nodesAtom, [
      ...get(nodesAtom).map((n) => ({ ...n, selected: false })),
      {
        ...node,
        selected: true,
        data: credentialId
          ? { ...node.data, config: { ...node.data.config, credentialId } }
          : node.data,
      },
    ])
    if (edge) set(edgesAtom, [...get(edgesAtom), edge])
    set(inspectorOpenAtom, true)
    markDirty(set)
  }
)

export const selectNodeAtom = atom(null, (get, set, nodeId: string) => {
  set(
    nodesAtom,
    get(nodesAtom).map((n) => ({ ...n, selected: n.id === nodeId }))
  )
})

function patchNodeData(
  get: Getter,
  set: Setter,
  id: string,
  patch: (data: WorkflowNodeData) => WorkflowNodeData
) {
  set(
    nodesAtom,
    get(nodesAtom).map((n) => (n.id === id ? { ...n, data: patch(n.data) } : n))
  )
  markDirty(set)
}

export const updateNodeDataAtom = atom(
  null,
  (
    get,
    set,
    {
      id,
      data,
    }: {
      id: string
      data: Partial<Pick<WorkflowNodeData, "label" | "description" | "enabled">>
    }
  ) => {
    saveHistory(get, set, `${id}:data:${Object.keys(data).join()}`)
    patchNodeData(get, set, id, (current) => ({ ...current, ...data }))
  }
)

export const updateNodeConfigAtom = atom(
  null,
  (
    get,
    set,
    { id, key, value }: { id: string; key: string; value: unknown }
  ) => {
    saveHistory(get, set, `${id}:config:${key}`)
    patchNodeData(get, set, id, (current) => ({
      ...current,
      config: { ...current.config, [key]: value },
    }))

    const updated = get(nodesAtom).find((n) => n.id === id)
    const handles = getNodeOutputHandles(updated?.data)
    if (handles) {
      const validHandles = new Set(handles.map((handle) => handle.id))
      const currentEdges = get(edgesAtom)
      const nextEdges = currentEdges.filter(
        (edge) =>
          edge.source !== id ||
          !edge.sourceHandle ||
          validHandles.has(edge.sourceHandle)
      )
      if (nextEdges.length !== currentEdges.length) {
        set(edgesAtom, nextEdges)
      }
    }
  }
)

function browserTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"
  } catch {
    return "UTC"
  }
}

export function getInitialActionConfig(
  provider: ProviderId,
  actionId: ActionId
): Record<string, unknown> {
  const defaults = getActionDefaults(provider, actionId)
  if (provider === PROVIDER_IDS.TRIGGER && actionId === ACTION_IDS.SCHEDULE) {
    return { ...defaults, timezone: browserTimezone(), actionId }
  }
  return { ...defaults, actionId }
}

// Changes what a step does. Triggers only switch to other triggers and actions
// to other actions, so a workflow always starts with its trigger.
export const setNodeActionAtom = atom(
  null,
  (
    get,
    set,
    {
      id,
      provider,
      actionId,
    }: { id: string; provider: ProviderId; actionId: ActionId }
  ) => {
    const nodes = get(nodesAtom)
    const node = nodes.find((n) => n.id === id)
    if (!node) return
    const wantsTrigger = provider === PROVIDER_IDS.TRIGGER
    const isTrigger = node.data.provider === PROVIDER_IDS.TRIGGER
    if (node.data.provider && wantsTrigger !== isTrigger) return
    if (wantsTrigger && !isTrigger && get(triggerAtom)) return

    saveHistory(get, set)
    const oldAction = findNodeAction(node.data)
    const keepCredential =
      oldAction?.credential?.provider ===
      findAction(provider, actionId)?.credential?.provider
    const credentialId =
      (keepCredential ? node.data.config?.credentialId : undefined) ??
      defaultCredentialId(get, provider, actionId)
    // Rename steps that still carry the old action's default name.
    const label = node.data.label?.trim() ?? ""
    const hasDefaultLabel =
      !label ||
      (oldAction &&
        label.toLowerCase().replace(/ \d+$/, "") ===
          oldAction.label.toLowerCase())

    const data: WorkflowNodeData = {
      ...node.data,
      label: hasDefaultLabel
        ? getDefaultNodeLabel(nodes, provider, actionId, id)
        : node.data.label,
      provider,
      ...(wantsTrigger && { enabled: undefined }),
      config: {
        ...getInitialActionConfig(provider, actionId),
        ...(credentialId ? { credentialId } : {}),
      },
    }
    patchNodeData(get, set, id, () => data)

    const handles = getNodeOutputHandles(data)
    set(
      edgesAtom,
      get(edgesAtom).flatMap((edge) => {
        if (wantsTrigger && edge.target === id) return []
        if (edge.source !== id || !edge.sourceHandle) return [edge]
        if (!handles) return [{ ...edge, sourceHandle: null }]
        return handles.some((h) => h.id === edge.sourceHandle) ? [edge] : []
      })
    )
  }
)

function deleteNodes(
  get: Getter,
  set: Setter,
  predicate: (node: WorkflowNode) => boolean
) {
  const removedIds = new Set(
    get(nodesAtom)
      .filter(predicate)
      .map((n) => n.id)
  )
  if (removedIds.size === 0) return

  saveHistory(get, set)
  set(
    nodesAtom,
    get(nodesAtom).filter((n) => !removedIds.has(n.id))
  )
  set(
    edgesAtom,
    get(edgesAtom).filter(
      (e) => !removedIds.has(e.source) && !removedIds.has(e.target)
    )
  )
  set(inspectorOpenAtom, false)
  markDirty(set)
}

export const deleteNodeAtom = atom(null, (get, set, nodeId: string) => {
  deleteNodes(get, set, (n) => n.id === nodeId)
})

export const deleteSelectedNodesAtom = atom(null, (get, set) => {
  deleteNodes(get, set, (n) => n.selected === true)
})

export const commitGraphAtom = atom(
  null,
  (get, set, { nodes, edges }: HistoryState) => {
    saveHistory(get, set)
    set(nodesAtom, nodes)
    set(edgesAtom, edges)
    set(previewAtom, null)
    markDirty(set)
  }
)

export const tidyLayoutAtom = atom(null, (get, set) => {
  const nodes = get(nodesAtom)
  if (nodes.length < 2) return
  const edges = get(edgesAtom)
  saveHistory(get, set)
  set(nodesAtom, layoutWorkflowNodes(nodes, edges))
  markDirty(set)
})

// Before running or activating: on problems, show the first offending step.
export const checkWorkflowAtom = atom(null, (get, set, action: string) => {
  const { workflowError, nodeProblems } = get(problemsAtom)
  if (workflowError) {
    toast.error(workflowError)
    return false
  }
  const [firstId, firstProblem] = nodeProblems.entries().next().value ?? []
  if (!firstId) return true
  set(switchTabAtom, "editor")
  set(selectNodeAtom, firstId)
  set(inspectorOpenAtom, true)
  toast.error(
    nodeProblems.size === 1
      ? `Fix this step before ${action}`
      : `Fix ${nodeProblems.size} steps before ${action}`,
    { description: firstProblem }
  )
  return false
})

// ---------------------------------------------------------------------------
// Undo / redo
// ---------------------------------------------------------------------------

function restoreState(
  get: Getter,
  set: Setter,
  fromAtom: typeof historyAtom,
  toAtom: typeof futureAtom
) {
  const stack = get(fromAtom)
  if (!stack.length) return
  set(toAtom, [
    ...get(toAtom),
    { nodes: get(nodesAtom), edges: get(edgesAtom) },
  ])
  const nextStack = [...stack]
  const state = nextStack.pop()!
  set(fromAtom, nextStack)
  set(nodesAtom, state.nodes)
  set(edgesAtom, state.edges)
  set(lastHistoryAtom, { key: "", at: 0 })
  markDirty(set)
}

export const undoAtom = atom(null, (get, set) => {
  restoreState(get, set, historyAtom, futureAtom)
})

export const redoAtom = atom(null, (get, set) => {
  restoreState(get, set, futureAtom, historyAtom)
})

export const canUndoAtom = atom((get) => get(historyAtom).length > 0)
export const canRedoAtom = atom((get) => get(futureAtom).length > 0)
