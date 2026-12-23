"use client"

import {
  BaseEdge,
  EdgeLabelRenderer,
  getBezierPath,
  getSmoothStepPath,
  useStore,
  type ConnectionLineComponentProps,
  type EdgeProps,
} from "@xyflow/react"
import { useSetAtom } from "jotai"
import { X } from "lucide-react"
import {
  NODE_HEIGHT,
  getNodeOutputHandles,
  type WorkflowNodeData,
} from "@n8n/actions"
import { deleteEdgeAtom } from "@/store/workflow-store"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"

export function Edge({
  id,
  source,
  sourceHandleId,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  selected,
  selectable,
  markerEnd,
}: EdgeProps) {
  const deleteEdge = useSetAtom(deleteEdgeAtom)
  // The canvas zoom also scales SVG strokes. Keep wires legible at fit-to-screen.
  const zoom = useStore((state) => state.transform[2])
  const sourceNode = useStore((state) =>
    sourceHandleId ? state.nodeLookup.get(source) : undefined
  )
  const scale = Math.max(1, 1 / zoom)
  const dx = targetX - sourceX
  const dy = targetY - sourceY
  const backwards = dx < 0 && Math.abs(dy) < NODE_HEIGHT
  const route = backwards ? getSmoothStepPath : getBezierPath
  const [path, labelX, labelY] = route({
    ...(backwards
      ? {
          centerY: Math.min(sourceY, targetY) - NODE_HEIGHT / 2 - 32,
          borderRadius: 14,
        }
      : {}),
    sourceX,
    sourceY,
    sourcePosition,
    targetX,
    targetY,
    targetPosition,
  })

  const branchHandle = sourceHandleId
    ? getNodeOutputHandles(
        sourceNode?.data as WorkflowNodeData | undefined
      )?.find((handle) => handle.id === sourceHandleId)
    : undefined

  return (
    <>
      <BaseEdge
        id={id}
        path={path}
        markerEnd={markerEnd}
        style={{ strokeWidth: (selected ? 2.25 : 1.75) * scale }}
        interactionWidth={18 * scale}
      />
      {!selected &&
        !branchHandle &&
        (backwards || dx >= 0) &&
        Math.hypot(dx, dy) * zoom > 14 && (
          <path
            className={
              backwards
                ? undefined
                : String.raw`opacity-0 transition-opacity in-[.react-flow\_\_edge:hover]:opacity-100`
            }
            d="M-2 -3.5 L1.5 0 L-2 3.5"
            transform={`translate(${labelX} ${labelY}) rotate(${backwards ? 180 : (Math.atan2(2 * dy, dx) * 180) / Math.PI}) scale(${scale})`}
            fill="none"
            stroke="var(--xy-edge-stroke)"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={1.75}
            pointerEvents="none"
          />
        )}
      {(branchHandle || (selected && selectable !== false)) && (
        <EdgeLabelRenderer>
          <div
            style={{
              transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)`,
            }}
            className="nodrag nopan pointer-events-auto absolute flex items-center gap-1"
          >
            {branchHandle && (
              <span
                className={cn(
                  "rounded-full border bg-card px-2 py-0.5 text-[11px] font-medium shadow-xs",
                  branchHandle.tone === "success" &&
                    "border-success/30 text-success",
                  branchHandle.tone === "destructive" &&
                    "border-destructive/30 text-destructive",
                  branchHandle.tone === "info" && "border-info/30 text-info",
                  (!branchHandle.tone || branchHandle.tone === "default") &&
                    "text-muted-foreground"
                )}
              >
                {branchHandle.label}
              </span>
            )}
            {selected && selectable !== false && (
              <Button
                variant="outline"
                size="icon-xs"
                aria-label="Remove connection"
                onClick={() => deleteEdge(id)}
                className="bg-card text-muted-foreground shadow-md hover:border-destructive hover:text-destructive"
              >
                <X />
              </Button>
            )}
          </div>
        </EdgeLabelRenderer>
      )}
    </>
  )
}

export function ConnectionLine({
  fromX,
  fromY,
  fromPosition,
  toX,
  toY,
  toPosition,
}: ConnectionLineComponentProps) {
  const zoom = useStore((state) => state.transform[2])
  const [path] = getBezierPath({
    sourceX: fromX,
    sourceY: fromY,
    sourcePosition: fromPosition,
    targetX: toX,
    targetY: toY,
    targetPosition: toPosition,
  })

  return (
    <g>
      <path
        d={path}
        fill="none"
        stroke="var(--xy-edge-stroke-selected)"
        strokeWidth={1.75 / zoom}
        strokeLinecap="round"
        strokeDasharray={`${4 / zoom} ${5 / zoom}`}
      />
      <circle
        cx={toX}
        cy={toY}
        r={4}
        fill="var(--xy-edge-stroke-selected)"
        stroke="var(--surface)"
        strokeWidth={2}
      />
    </g>
  )
}
