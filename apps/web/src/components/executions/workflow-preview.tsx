"use client";

import { useMemo } from "react";
import { ReactFlowProvider } from "@xyflow/react";
import { Canvas } from "@/components/ai-elements/canvas";
import { Controls } from "@/components/ai-elements/controls";
import { ActionNode } from "@/components/workflow/nodes/action-node";
import { Edge } from "@/components/ai-elements/edge";
import type { WorkflowEdge } from "@/store/workflow-store";
import { useAtomValue, useSetAtom } from "jotai";
import {
  selectedExecutionAtom,
  selectedNodeAtom,
  selectNodeByIdAtom,
} from "@/store/execution-store";

const NODE_TYPES = { action: ActionNode } as const;
const EDGE_TYPES = { edge: Edge } as const;
const FIT_VIEW_OPTIONS = { maxZoom: 1, minZoom: 0.5, padding: 0.3 } as const;

export function WorkflowPreview() {
  const selectNodeById = useSetAtom(selectNodeByIdAtom);
  const execution = useAtomValue(selectedExecutionAtom);
  const selectedNode = useAtomValue(selectedNodeAtom);

  const nodes = useMemo(
    () =>
      execution?.nodeExecutions.map((exec, i) => ({
        id: exec.nodeId,
        type: "action",
        position: { x: i * 280, y: i % 2 === 0 ? 0 : 80 },
        selected: exec.nodeId === selectedNode?.nodeId,
        data: {
          label: exec.nodeName,
          provider: exec.nodeType,
          config: { actionId: exec.actionId },
          status: exec.status,
        },
      })) || [],
    [execution?.nodeExecutions, selectedNode?.nodeId],
  );

  const edges = useMemo<WorkflowEdge[]>(
    () =>
      nodes.slice(0, -1).map((node, i) => ({
        id: `e-${node.id}-${nodes[i + 1].id}`,
        source: node.id,
        target: nodes[i + 1].id,
        type: "edge",
      })),
    [nodes],
  );

  return (
    <ReactFlowProvider>
      <div className="relative min-h-0 flex-1">
        <Canvas
          nodes={nodes}
          edges={edges}
          nodeTypes={NODE_TYPES}
          edgeTypes={EDGE_TYPES}
          fitViewOptions={FIT_VIEW_OPTIONS}
          fitView
          nodesDraggable={false}
          nodesConnectable={false}
          onNodeClick={(_, node) => selectNodeById(node.id)}
          panOnDrag
          zoomOnScroll
        >
          <Controls
            fitViewOptions={FIT_VIEW_OPTIONS}
            orientation="horizontal"
            showInteractive={false}
            showFitView
            showZoom
          />
        </Canvas>
      </div>
    </ReactFlowProvider>
  );
}
