"use client"

import { useMemo } from "react"
import {
  Background,
  BackgroundVariant,
  ReactFlow,
  ReactFlowProvider,
} from "@xyflow/react"
import { useAtomValue } from "jotai"
import type { NodeExecution } from "@n8n/db"
import { NODE_WIDTH } from "@n8n/actions"
import {
  FIT_VIEW_OPTIONS,
  type WorkflowEdge,
  type WorkflowNode,
} from "@/lib/workflow"
import { ActionNode } from "@/components/editor/action-node"
import { Edge } from "@/components/editor/edge"
import { edgesAtom, nodesAtom } from "@/store/workflow-store"

const nodeTypes = { action: ActionNode }
const edgeTypes = { edge: Edge }

type RunGraphProps = {
  steps: NodeExecution[]
  selectedStepId: string | null
  onSelect: (nodeId: string) => void
}

// Draws the run on the current workflow layout. Steps that have since been
// removed from the workflow are laid out in a row beneath it.
export function RunGraph({ steps, selectedStepId, onSelect }: RunGraphProps) {
  const workflowNodes = useAtomValue(nodesAtom)
  const workflowEdges = useAtomValue(edgesAtom)

  const { nodes, edges } = useMemo(() => {
    const byId = new Map(workflowNodes.map((node) => [node.id, node]))
    const stepIds = new Set(steps.map((step) => step.nodeId))
    const bottom =
      Math.max(0, ...workflowNodes.map((node) => node.position.y)) + 160

    let orphan = 0
    const nodes: WorkflowNode[] = steps.map((step) => {
      const current = byId.get(step.nodeId)
      return {
        id: step.nodeId,
        type: "action",
        selected: step.nodeId === selectedStepId,
        position: current?.position ?? {
          x: orphan++ * (NODE_WIDTH + 60),
          y: bottom,
        },
        data: {
          label: step.label || current?.data.label,
          provider: step.provider as WorkflowNode["data"]["provider"],
          config: { ...current?.data.config, actionId: step.actionId },
          status: step.status,
        },
      }
    })

    const edges: WorkflowEdge[] = workflowEdges
      .filter((edge) => stepIds.has(edge.source) && stepIds.has(edge.target))
      .map((edge) => ({
        ...edge,
        selectable: false,
        className: steps.some(
          (step) => step.nodeId === edge.target && step.status === "RUNNING"
        )
          ? "running"
          : undefined,
      }))

    return { nodes, edges }
  }, [selectedStepId, steps, workflowEdges, workflowNodes])

  return (
    <div className="relative min-h-0 flex-1">
      <ReactFlowProvider>
        <ReactFlow
          nodes={nodes}
          edges={edges}
          nodeTypes={nodeTypes}
          edgeTypes={edgeTypes}
          onNodeClick={(_, node) => onSelect(node.id)}
          nodesDraggable={false}
          nodesConnectable={false}
          elementsSelectable={false}
          deleteKeyCode={null}
          panOnScroll
          zoomOnDoubleClick={false}
          fitView
          fitViewOptions={FIT_VIEW_OPTIONS}
          minZoom={FIT_VIEW_OPTIONS.minZoom}
          maxZoom={1.5}
          proOptions={{ hideAttribution: true }}
        >
          <Background variant={BackgroundVariant.Dots} gap={20} size={1.2} />
        </ReactFlow>
      </ReactFlowProvider>
    </div>
  )
}
