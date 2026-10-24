import { useEffect, useRef, useState } from "react"
import { ReactFlow, Background } from "@xyflow/react"
import {
  Check,
  History,
  MousePointer2,
  Play,
  RotateCcw,
  Workflow,
} from "lucide-react"
import { ActionNode } from "@/components/editor/action-node"
import { ActionTile } from "@/components/action-icon"
import { StatusDot } from "@/components/status-badge"
import { Button } from "@/components/ui/button"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { cn } from "@/lib/utils"
import type { WorkflowNode } from "@/lib/workflow"
import type { Sample } from "./samples"

const nodeTypes = { action: ActionNode }

export function Workbench({
  sample,
  initialStep = 1,
}: {
  sample: Sample
  initialStep?: number
}) {
  const { actions, name } = sample
  const [step, setStep] = useState(initialStep)
  const [progress, setProgress] = useState(-1)
  const [logs, setLogs] = useState(false)
  const [width, setWidth] = useState(0)
  const wide = width >= actions.length * 205
  const frame = useRef<HTMLDivElement>(null)
  const done = progress === actions.length
  const running = progress >= 0 && !done
  const active = running ? progress : step

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) =>
      setWidth(Math.round(entry.contentRect.width))
    )
    observer.observe(frame.current!)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    if (!running) return
    const timer = setTimeout(() => setProgress(progress + 1), 530)
    return () => clearTimeout(timer)
  }, [progress, running])

  const nodes: WorkflowNode[] = actions.map(
    ({ label, provider, config }, i) => ({
      type: "action",
      id: String(i),
      position: { x: i * 315, y: 0 },
      selected: !running && step === i,
      ariaLabel: label,
      data: {
        label,
        provider,
        config,
        status:
          progress > i ? "SUCCESS" : i === progress ? "RUNNING" : undefined,
      },
    })
  )
  const edges = nodes.slice(1).map(({ id }, i) => ({
    id: "edge" + id,
    source: String(i),
    ...(actions[i]?.actionId === "condition" ? { sourceHandle: "true" } : {}),
    target: id,
    className: progress === i + 1 && running ? "running" : "",
    style: progress > i + 1 ? { stroke: "var(--success)" } : undefined,
  }))
  const output = actions[active].output
  return (
    <div
      ref={frame}
      className="overflow-hidden rounded-3xl border bg-card text-left text-sm text-foreground"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b px-3 py-2.5 sm:grid sm:grid-cols-[1fr_auto_1fr] sm:px-5">
        <span className="flex items-center gap-2 font-medium">
          <Workflow className="size-4 text-muted-foreground" />
          {name}
        </span>
        <Tabs
          value={logs ? "runs" : "editor"}
          onValueChange={(tab: string) => setLogs(tab === "runs")}
          className="max-sm:order-last max-sm:w-full"
        >
          <TabsList className="bg-muted max-sm:w-full">
            <TabsTrigger value="editor" className="px-4">
              Editor
            </TabsTrigger>
            <TabsTrigger value="runs" className="px-4">
              Runs
            </TabsTrigger>
          </TabsList>
        </Tabs>
        <Button
          size="sm"
          className="justify-self-end"
          disabled={running}
          onClick={() => {
            setStep(actions.length - 1)
            setProgress(0)
          }}
        >
          {done ? (
            <RotateCcw data-icon="inline-start" />
          ) : (
            <Play data-icon="inline-start" className="fill-current" />
          )}
          {running ? "Running…" : done ? "Run again" : "Run demo"}
        </Button>
      </div>
      {!logs && wide ? (
        <div className="h-52 w-full">
          <ReactFlow<WorkflowNode>
            key={width}
            nodeTypes={nodeTypes}
            nodes={nodes}
            edges={edges}
            nodesDraggable={false}
            nodesConnectable={false}
            elementsSelectable={false}
            edgesFocusable={false}
            zoomOnScroll={false}
            zoomOnDoubleClick={false}
            zoomOnPinch={false}
            panOnDrag={false}
            preventScrolling={false}
            deleteKeyCode={null}
            fitView
            fitViewOptions={{ maxZoom: 1, padding: 0.09 }}
            onNodeClick={(_, node) => {
              if (!running) setStep(Number(node.id))
            }}
            className="[&_.react-flow\_\_attribution_a]:text-foreground/70 [&_.react-flow\_\_node]:cursor-pointer"
          >
            <Background gap={18} size={1} />
          </ReactFlow>
        </div>
      ) : (
        <div
          className={cn(
            "flex min-h-52 flex-col justify-center px-3 py-2",
            logs ? "bg-background" : "gap-2 bg-surface py-4"
          )}
        >
          {actions.map((action, i) => (
            <button
              key={action.label}
              aria-pressed={active === i}
              onClick={() => setStep(i)}
              disabled={running}
              className={cn(
                "flex w-full items-center gap-2 px-3 py-2 text-left text-xs sm:text-sm",
                logs
                  ? "rounded-md"
                  : "mx-auto max-w-96 rounded-2xl border bg-card shadow-xs",
                active === i &&
                  (logs ? "bg-muted" : "border-info ring-2 ring-info/15")
              )}
            >
              <ActionTile {...action} size="sm" />
              {action.label}
              <span className="ml-auto flex min-w-0 items-center gap-2 truncate font-mono text-[11px] text-foreground/70">
                {logs
                  ? progress === i
                    ? "Running"
                    : progress > i || progress === -1
                      ? [0, 425, 1, 438][i] + " ms"
                      : "Queued"
                  : null}
                {(logs || progress >= 0) && (
                  <StatusDot
                    status={
                      logs && progress === -1
                        ? "SUCCESS"
                        : (nodes[i].data.status ?? "PENDING")
                    }
                  />
                )}
              </span>
            </button>
          ))}
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t px-4 py-3 text-xs text-muted-foreground">
        <span role="status" className="flex items-center gap-2 max-sm:sr-only">
          {done ? (
            <Check className="size-4 text-success" />
          ) : logs ? (
            <History className="size-4" />
          ) : (
            <MousePointer2 className="size-4" />
          )}
          {running
            ? actions[active].label + "…"
            : done
              ? "Demo complete"
              : logs
                ? "Sample run · Select a step"
                : "Select a step to see its output"}
        </span>
        <span className="flex flex-wrap items-center gap-2">
          {actions[active].label}
          <code className="rounded-md bg-muted px-2 py-1 break-all text-foreground">
            {output}
          </code>
        </span>
      </div>
    </div>
  )
}
