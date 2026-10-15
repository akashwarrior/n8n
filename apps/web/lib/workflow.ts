import type { Edge, Node } from "@xyflow/react"
import type { WorkflowNodeData } from "@n8n/actions"

export type WorkflowNode = Node<WorkflowNodeData>
export type WorkflowEdge = Edge
export type { WorkflowNodeData }

export const FIT_VIEW_OPTIONS = {
  maxZoom: 1,
  minZoom: 0.25,
  padding: 0.25,
  duration: 0,
} as const

// True when connecting source -> target would close a loop.
export function wouldCreateCycle(
  edges: WorkflowEdge[],
  source: string,
  target: string
): boolean {
  if (source === target) return true
  const queue = [target]
  const seen = new Set(queue)

  while (queue.length) {
    const current = queue.shift()!
    for (const edge of edges) {
      if (edge.source !== current || seen.has(edge.target)) continue
      if (edge.target === source) return true
      seen.add(edge.target)
      queue.push(edge.target)
    }
  }
  return false
}

// Nodes whose output is available to `nodeId`: everything upstream of it.
export function getUpstreamNodes(
  nodes: WorkflowNode[],
  edges: WorkflowEdge[],
  nodeId: string
): WorkflowNode[] {
  const upstream = new Set<string>()
  const queue = [nodeId]

  while (queue.length) {
    const current = queue.shift()!
    for (const edge of edges) {
      if (edge.target !== current || upstream.has(edge.source)) continue
      upstream.add(edge.source)
      queue.push(edge.source)
    }
  }
  return nodes.filter((node) => upstream.has(node.id))
}
