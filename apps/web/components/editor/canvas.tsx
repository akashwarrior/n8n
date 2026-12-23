"use client"

import { useEffect, useEffectEvent, useRef, useState } from "react"
import {
  Background,
  BackgroundVariant,
  ConnectionMode,
  ReactFlow,
  useReactFlow,
  type Connection,
  type Edge as FlowEdge,
  type FinalConnectionState,
} from "@xyflow/react"
import { nanoid } from "nanoid"
import { useAtomValue, useSetAtom } from "jotai"
import {
  Hand,
  LayoutGrid,
  MousePointer2,
  Plus,
  Redo2,
  Undo2,
} from "lucide-react"
import {
  NODE_HEIGHT,
  NODE_PITCH,
  NODE_WIDTH,
  PROVIDER_IDS,
  findFreePosition,
  pickSourceHandle,
} from "@n8n/actions"
import {
  FIT_VIEW_OPTIONS,
  wouldCreateCycle,
  type WorkflowNode,
} from "@/lib/workflow"
import { cn } from "@/lib/utils"
import { useIsMobile } from "@/hooks/use-mobile"
import { MobileSteps } from "./mobile-steps"
import { EmptyCanvas } from "./empty-canvas"
import { LastRun, StepPicker, ZoomControls } from "./canvas-controls"
import { Button } from "@/components/ui/button"

import { Kbd } from "@/components/ui/kbd"
import { Separator } from "@/components/ui/separator"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import {
  ActionMenuItems,
  type ActionChoice,
} from "@/components/editor/action-menu"
import { ActionNode, AppendStepContext } from "@/components/editor/action-node"
import { AiDraft } from "@/components/editor/ai-prompt"
import { ConnectionLine, Edge } from "@/components/editor/edge"
import {
  addEdgeAtom,
  addNodeAtom,
  aiEnabledAtom,
  canRedoAtom,
  canUndoAtom,
  edgesAtom,
  getDefaultNodeLabel,
  getInitialActionConfig,
  hasWebhookTriggerAtom,
  inspectorOpenAtom,
  inspectorVisibleAtom,
  previewAtom,
  nodesAtom,
  onEdgesChangeAtom,
  onNodesChangeAtom,
  redoAtom,
  tidyLayoutAtom,
  triggerAtom,
  undoAtom,
} from "@/store/workflow-store"

const nodeTypes = { action: ActionNode }
const edgeTypes = { edge: Edge }

type CanvasMode = "select" | "pan"

function isTyping(target: EventTarget | null) {
  const element = target as HTMLElement | null
  return Boolean(
    element?.closest("input, textarea, select, [contenteditable='true']")
  )
}

export function Canvas() {
  const nodes = useAtomValue(nodesAtom)
  const edges = useAtomValue(edgesAtom)
  const preview = useAtomValue(previewAtom)
  const isGenerating = preview !== null
  const onNodesChange = useSetAtom(onNodesChangeAtom)
  const onEdgesChange = useSetAtom(onEdgesChangeAtom)
  const addEdge = useSetAtom(addEdgeAtom)
  const addNode = useSetAtom(addNodeAtom)
  const setInspectorOpen = useSetAtom(inspectorOpenAtom)
  const inspectorVisible = useAtomValue(inspectorVisibleAtom)
  const undo = useSetAtom(undoAtom)
  const redo = useSetAtom(redoAtom)
  const tidyLayout = useSetAtom(tidyLayoutAtom)
  const wrapperRef = useRef<HTMLDivElement>(null)
  const {
    screenToFlowPosition,
    setCenter,
    getZoom,
    flowToScreenPosition,
    fitView,
  } = useReactFlow()
  const isMobile = useIsMobile()
  const [mode, setMode] = useState<CanvasMode>("select")
  const [mobileView, setMobileView] = useState<"Steps" | "Canvas">("Steps")
  const compact = isMobile && nodes.length > 0 && !isGenerating
  const showSteps = compact && mobileView === "Steps"
  const panning = isMobile || mode === "pan"

  const handleTidy = () => {
    if (isGenerating || nodes.length < 2) return
    tidyLayout()
    requestAnimationFrame(
      () => void fitView({ ...FIT_VIEW_OPTIONS, duration: 250 })
    )
  }

  const onKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if (isGenerating || isTyping(event.target) || event.altKey) return
    const key = event.key.toLowerCase()
    if (!(event.metaKey || event.ctrlKey)) {
      if (event.shiftKey && key === "f") {
        event.preventDefault()
        handleTidy()
        return
      }
      if (key === "v") setMode("select")
      if (key === "h") setMode("pan")
      return
    }
    if (key === "z") {
      event.preventDefault()
      if (event.shiftKey) redo()
      else undo()
    } else if (key === "y") {
      event.preventDefault()
      redo()
    }
  })
  useEffect(() => {
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [])

  const isValidConnection = (connection: Connection | FlowEdge) => {
    const { source, target, sourceHandle } = connection
    if (!source || !target) return false
    const targetNode = nodes.find((node) => node.id === target)
    if (!targetNode || targetNode.data.provider === PROVIDER_IDS.TRIGGER) {
      return false
    }
    if (
      edges.some(
        (edge) =>
          edge.source === source &&
          edge.target === target &&
          (edge.sourceHandle ?? null) === (sourceHandle ?? null)
      )
    ) {
      return false
    }
    return !wouldCreateCycle(edges, source, target)
  }

  const onConnect = (connection: Connection) => {
    if (
      !isValidConnection(connection) ||
      !connection.source ||
      !connection.target
    ) {
      return
    }
    addEdge({
      id: nanoid(),
      source: connection.source,
      target: connection.target,
      ...(connection.sourceHandle
        ? { sourceHandle: connection.sourceHandle }
        : {}),
      ...(connection.targetHandle
        ? { targetHandle: connection.targetHandle }
        : {}),
      type: "edge",
    })
  }

  // Dropping a connection on empty canvas creates the next step there.
  const onConnectEnd = (
    event: MouseEvent | TouchEvent,
    state: FinalConnectionState
  ) => {
    if (
      state.isValid ||
      state.toNode ||
      !(
        event.target instanceof Element &&
        event.target.closest(".react-flow__pane")
      ) ||
      !state.fromNode ||
      state.fromHandle?.type !== "source"
    ) {
      return
    }
    const point = "changedTouches" in event ? event.changedTouches[0]! : event
    const position = screenToFlowPosition({
      x: point.clientX,
      y: point.clientY,
    })
    const node: WorkflowNode = {
      id: nanoid(),
      type: "action",
      position: findFreePosition(nodes, {
        x: position.x,
        y: position.y - NODE_HEIGHT / 2,
      }),
      data: {},
    }
    addNode({
      node,
      edge: {
        id: nanoid(),
        source: state.fromNode.id,
        ...(state.fromHandle.id ? { sourceHandle: state.fromHandle.id } : {}),
        target: node.id,
        type: "edge",
      },
    })
  }

  function focusStep(node: WorkflowNode) {
    const zoom = Math.max(getZoom(), 0.78)
    const offset = isMobile ? 0 : 196 / zoom
    void setCenter(
      node.position.x + NODE_WIDTH / 2 + offset,
      node.position.y + NODE_HEIGHT / 2,
      { zoom, duration: 220 }
    )
  }

  function revealStep(node: WorkflowNode) {
    if (isMobile) return
    const rect = wrapperRef.current?.getBoundingClientRect()
    const right = flowToScreenPosition({
      x: node.position.x + NODE_WIDTH,
      y: node.position.y,
    }).x
    if (
      rect &&
      (right > rect.right - 408 || right < rect.left + NODE_WIDTH * getZoom())
    )
      focusStep(node)
  }

  // Adds a step after `sourceId` (or the selected step). A new trigger goes
  // in front of the workflow's first step.
  const addStep = ({ provider, actionId }: ActionChoice, sourceId?: string) => {
    const isTrigger = provider === PROVIDER_IDS.TRIGGER
    const roots = nodes.filter((n) => !edges.some((e) => e.target === n.id))
    const source = isTrigger
      ? undefined
      : (nodes.find((n) => (sourceId ? n.id === sourceId : n.selected)) ??
        (nodes.length === 1 && !sourceId ? nodes[0] : undefined))
    const target = isTrigger && roots.length === 1 ? roots[0] : undefined
    const rect = wrapperRef.current?.getBoundingClientRect()
    const center = rect
      ? screenToFlowPosition({
          x: rect.left + rect.width / 2,
          y: rect.top + rect.height / 2,
        })
      : { x: 0, y: 0 }
    const node: WorkflowNode = {
      id: nanoid(),
      type: "action",
      position: findFreePosition(
        nodes,
        source
          ? { x: source.position.x + NODE_PITCH, y: source.position.y }
          : target
            ? { x: target.position.x - NODE_PITCH, y: target.position.y }
            : { x: center.x - NODE_WIDTH / 2, y: center.y - NODE_HEIGHT / 2 }
      ),
      data: {
        label: getDefaultNodeLabel(nodes, provider, actionId),
        provider,
        config: getInitialActionConfig(provider, actionId),
      },
    }
    const sourceHandle = source && pickSourceHandle(source, edges)
    addNode({
      node,
      edge: source
        ? {
            id: nanoid(),
            source: source.id,
            ...(sourceHandle && { sourceHandle }),
            target: node.id,
            type: "edge",
          }
        : target && {
            id: nanoid(),
            source: node.id,
            target: target.id,
            type: "edge",
          },
    })
    focusStep(node)
  }

  return (
    <div
      ref={wrapperRef}
      className="relative isolate min-w-0 flex-1 overflow-hidden"
    >
      <div
        className="h-full"
        inert={showSteps || isGenerating}
        style={{ opacity: showSteps ? 0 : 1 }}
      >
        <AppendStepContext.Provider value={isGenerating ? null : addStep}>
          <ReactFlow
            nodes={preview?.nodes ?? nodes}
            edges={preview?.edges ?? edges}
            nodeTypes={nodeTypes}
            edgeTypes={edgeTypes}
            defaultEdgeOptions={{ type: "edge" }}
            onNodesChange={onNodesChange}
            onEdgesChange={isGenerating ? undefined : onEdgesChange}
            onConnect={onConnect}
            onConnectEnd={onConnectEnd}
            isValidConnection={isValidConnection}
            connectionMode={ConnectionMode.Strict}
            connectionLineComponent={ConnectionLine}
            onNodeClick={(_, node) => {
              setInspectorOpen(true)
              revealStep(node)
            }}
            onPaneClick={() => setInspectorOpen(false)}
            nodesDraggable={!isGenerating}
            nodesConnectable={!isGenerating}
            deleteKeyCode={isGenerating ? null : ["Backspace", "Delete"]}
            multiSelectionKeyCode={["Meta", "Control", "Shift"]}
            selectionOnDrag={!panning}
            panOnDrag={panning ? true : [1, 2]}
            panOnScroll
            zoomOnDoubleClick={false}
            fitView
            fitViewOptions={FIT_VIEW_OPTIONS}
            minZoom={FIT_VIEW_OPTIONS.minZoom}
            maxZoom={1.75}
            proOptions={{ hideAttribution: true }}
            className={cn(panning && "[&_.react-flow__pane]:cursor-grab")}
          >
            <Background variant={BackgroundVariant.Dots} gap={21} size={1.15} />
          </ReactFlow>
        </AppendStepContext.Provider>
      </div>
      {showSteps && <MobileSteps append={addStep} />}
      {nodes.length > 0 && !isGenerating && (
        <>
          <div className="absolute top-3.5 left-3.5 z-10 md:top-6 md:left-6">
            {compact ? (
              <Tabs
                value={mobileView}
                onValueChange={(view: "Steps" | "Canvas") => {
                  setMobileView(view)
                  if (view === "Canvas" && showSteps)
                    void fitView(FIT_VIEW_OPTIONS)
                }}
              >
                <TabsList className="border bg-card shadow-sm">
                  <TabsTrigger value="Steps">Steps</TabsTrigger>
                  <TabsTrigger value="Canvas">Canvas</TabsTrigger>
                </TabsList>
              </Tabs>
            ) : (
              <StepPicker focusStep={focusStep} />
            )}
          </div>
          {!inspectorVisible && (
            <div className="absolute top-3.5 right-3.5 z-10 md:top-6 md:right-6">
              <LastRun />
            </div>
          )}
          {!showSteps && (
            <div
              className={cn(
                "absolute z-10",
                isMobile
                  ? "bottom-20 left-1/2 -translate-x-1/2"
                  : inspectorVisible
                    ? "top-6 right-[calc(23rem+2.25rem)]"
                    : "bottom-6 left-6"
              )}
            >
              <ZoomControls />
            </div>
          )}
        </>
      )}

      {nodes.length === 0 && !isGenerating && <EmptyCanvas onAdd={addStep} />}

      <CanvasToolbar
        mode={panning ? "pan" : "select"}
        onModeChange={(next) => setMode(next)}
        onAdd={addStep}
        onTidy={handleTidy}
        disabled={isGenerating}
        className={cn(
          nodes.length === 0 ? "bottom-3.5" : "bottom-3.5 md:bottom-6",
          inspectorVisible && !isMobile
            ? "left-[calc((100%-24.5rem)/2)]"
            : "left-1/2"
        )}
      />
    </div>
  )
}

function CanvasToolbar({
  mode,
  onModeChange,
  onAdd,
  onTidy,
  disabled,
  className,
}: {
  mode: CanvasMode
  onModeChange: (mode: CanvasMode) => void
  onAdd: (choice: ActionChoice) => void
  onTidy: () => void
  disabled: boolean
  className?: string
}) {
  const nodes = useAtomValue(nodesAtom)
  const hasTrigger = Boolean(useAtomValue(triggerAtom))
  const hasWebhookTrigger = useAtomValue(hasWebhookTriggerAtom)
  const canUndo = useAtomValue(canUndoAtom)
  const canRedo = useAtomValue(canRedoAtom)
  const undo = useSetAtom(undoAtom)
  const redo = useSetAtom(redoAtom)
  const aiEnabled = useAtomValue(aiEnabledAtom)
  const isMobile = useIsMobile()

  const tools = [
    {
      label: "Undo",
      hint: "⌘Z",
      icon: Undo2,
      onClick: undo,
      disabled: !canUndo,
    },
    {
      label: "Redo",
      hint: "⇧⌘Z",
      icon: Redo2,
      onClick: redo,
      disabled: !canRedo,
    },
    {
      label: "Tidy up",
      hint: "⇧F",
      icon: LayoutGrid,
      onClick: onTidy,
      disabled: nodes.length < 2,
    },
  ]

  return (
    <div
      role="group"
      aria-label="Workflow tools"
      className={cn(
        "absolute z-10 flex -translate-x-1/2 items-center gap-1 rounded-3xl border bg-card p-1.5 shadow-lg shadow-foreground/5 transition-[left] duration-200 md:p-2",
        className
      )}
    >
      <DropdownMenu>
        <DropdownMenuTrigger render={<Button size="lg" disabled={disabled} />}>
          <Plus data-icon="inline-start" />
          {hasTrigger ? "Add step" : "Add trigger"}
        </DropdownMenuTrigger>
        <DropdownMenuContent
          side="top"
          align="start"
          sideOffset={10}
          className="w-64"
        >
          <ActionMenuItems
            mode={hasTrigger ? "actions" : "triggers"}
            hasWebhookTrigger={hasWebhookTrigger}
            onSelect={onAdd}
          />
        </DropdownMenuContent>
      </DropdownMenu>

      {!isMobile && (
        <>
          <Separator orientation="vertical" className="mx-1 h-5 self-center" />
          <ToggleGroup
            value={[mode]}
            onValueChange={(value) =>
              value[0] && onModeChange(value[0] as CanvasMode)
            }
            aria-label="Canvas tool"
          >
            <ToolTip label="Select" hint="V">
              <ToggleGroupItem
                value="select"
                aria-label="Select"
                className="size-9 aria-pressed:bg-accent aria-pressed:text-accent-foreground"
              >
                <MousePointer2 />
              </ToggleGroupItem>
            </ToolTip>
            <ToolTip label="Pan" hint="H">
              <ToggleGroupItem
                value="pan"
                aria-label="Pan"
                className="size-9 aria-pressed:bg-accent aria-pressed:text-accent-foreground"
              >
                <Hand />
              </ToggleGroupItem>
            </ToolTip>
          </ToggleGroup>
        </>
      )}

      <Separator orientation="vertical" className="mx-1 h-5 self-center" />
      {tools.map((tool) => (
        <ToolTip key={tool.label} label={tool.label} hint={tool.hint}>
          <Button
            variant="ghost"
            size="icon"
            aria-label={tool.label}
            disabled={disabled || tool.disabled}
            onClick={() => tool.onClick()}
          >
            <tool.icon />
          </Button>
        </ToolTip>
      ))}

      {aiEnabled && (
        <>
          <Separator orientation="vertical" className="mx-1 h-5 self-center" />
          <AiDraft />
        </>
      )}
    </div>
  )
}

function ToolTip({
  label,
  hint,
  children,
}: {
  label: string
  hint?: string
  children: React.ReactElement
}) {
  return (
    <Tooltip>
      <TooltipTrigger render={children} />
      <TooltipContent
        side="top"
        sideOffset={8}
        className="flex items-center gap-2"
      >
        {label}
        {hint && <Kbd>{hint}</Kbd>}
      </TooltipContent>
    </Tooltip>
  )
}
