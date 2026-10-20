"use client"

import { createContext, memo, useContext, useEffect } from "react"
import {
  Handle,
  Position,
  useEdges,
  useUpdateNodeInternals,
  type NodeProps,
} from "@xyflow/react"
import { useAtomValue } from "jotai"
import { CircleAlert, EyeOff, Plus } from "lucide-react"
import {
  ACTION_IDS,
  NODE_WIDTH,
  PROVIDER_IDS,
  findNodeAction,
  findProvider,
  getActionId,
  getNodeHeight,
  getNodeOutputHandles,
  normalizeConditionRules,
  normalizeSwitchCases,
  normalizeTransformFields,
  summarizeSchedule,
  type WorkflowNodeData,
} from "@n8n/actions"
import { getStatusMeta, isActiveStatus } from "@/lib/executions"
import type { WorkflowNode } from "@/lib/workflow"
import { cn } from "@/lib/utils"
import { ActionIcon, stepStyle } from "@/components/action-icon"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
} from "@/components/ui/dropdown-menu"
import { ActionMenuItems, type ActionChoice } from "./action-menu"
import { hasWebhookTriggerAtom, problemsAtom } from "@/store/workflow-store"

const OPERATOR_SYMBOLS: Record<string, string> = {
  equals: "=",
  not_equals: "≠",
  greater_than: ">",
  greater_or_equal: "≥",
  less_than: "<",
  less_or_equal: "≤",
  contains: "contains",
  not_contains: "not contains",
  starts_with: "starts with",
  ends_with: "ends with",
  regex: "matches",
  is_empty: "is empty",
  is_not_empty: "is not empty",
  is_true: "is true",
  is_false: "is false",
}

// One glanceable line describing what the step is configured to do.
function summarize({ config = {} }: WorkflowNodeData): string | null {
  switch (config.actionId) {
    case ACTION_IDS.HTTP_REQUEST:
      return config.url
        ? `${config.method ?? "POST"} ${String(config.url).replace(/^https?:\/\//, "")}`
        : null
    case ACTION_IDS.CONDITION: {
      const rules = normalizeConditionRules(config.rules)
      if (rules.length === 0) return null
      if (rules.length === 1 && rules[0]!.left) {
        const op =
          OPERATOR_SYMBOLS[rules[0]!.operator] ??
          rules[0]!.operator.replace(/_/g, " ")
        return `${rules[0]!.left} ${op} ${rules[0]!.right ?? ""}`.trim()
      }
      return `${rules.length} rules (${config.match === "any" ? "OR" : "AND"})`
    }
    case ACTION_IDS.SWITCH: {
      const cases = normalizeSwitchCases(config.cases)
      return config.value
        ? `${cases.length} cases · ${config.value}`
        : `${cases.length} cases`
    }
    case ACTION_IDS.TRANSFORM: {
      if (config.mode === "json") return "JSON template"
      const count = normalizeTransformFields(config.fields).filter((f) =>
        f.key.trim()
      ).length
      return count > 0
        ? `Set ${count} ${count === 1 ? "field" : "fields"}`
        : null
    }
    case ACTION_IDS.LOOP:
      return config.items ? `For each ${config.items}` : null
    case ACTION_IDS.DELAY:
      return config.duration
        ? `Wait ${config.duration} ${config.unit ?? "seconds"}`
        : null
    case ACTION_IDS.RESPOND_WEBHOOK:
      return `HTTP ${config.statusCode ?? 200} · ${config.contentType ?? "application/json"}`
    case ACTION_IDS.AI_GENERATE:
      return config.model
        ? `${config.model} · ${config.outputFormat === "json" ? "JSON" : "Text"}`
        : null
    case ACTION_IDS.SEND_EMAIL:
      return config.to ? `To ${config.to}` : null
    case ACTION_IDS.SCHEDULE:
      return summarizeSchedule(config)
    case ACTION_IDS.WEBHOOK:
      return `${config.method ?? "POST"} · ${config.responseMode === "respond_node" ? "Custom response" : "202 Accepted"}`
    default:
      return null
  }
}

export const AppendStepContext = createContext<
  ((choice: ActionChoice, id: string) => void) | null
>(null)

export const ActionNode = memo(function ActionNode({
  id,
  data,
  selected,
}: NodeProps<WorkflowNode>) {
  const updateNodeInternals = useUpdateNodeInternals()
  const status = data.status
  // Run snapshots show the run's status instead of editing problems.
  const problem = useAtomValue(problemsAtom).nodeProblems.get(id)
  const issue = status ? undefined : problem
  const actionId = getActionId(data)
  const action = findNodeAction(data)
  const isTrigger = data.provider === PROVIDER_IDS.TRIGGER
  const disabled = data.enabled === false
  const append = useContext(AppendStepContext)
  const edges = useEdges()
  const hasWebhookTrigger = useAtomValue(hasWebhookTriggerAtom)
  const outputHandles = getNodeOutputHandles(data)
  const handleSignature = outputHandles
    ? outputHandles.map((h) => h.id).join("|")
    : ""

  useEffect(() => {
    updateNodeInternals(id)
  }, [id, handleSignature, updateNodeInternals])

  const terminal =
    append && !outputHandles && !edges.some((edge) => edge.source === id)
  const name = data.label || action?.label || "New step"
  const provider = findProvider(data.provider)?.label
  const kind = isTrigger
    ? "Trigger"
    : actionId === ACTION_IDS.CONDITION || actionId === ACTION_IDS.SWITCH
      ? "Branch"
      : actionId === ACTION_IDS.LOOP
        ? "Loop"
        : data.provider === PROVIDER_IDS.SYSTEM
          ? "Action"
          : provider || "Step"
  const summary = status
    ? getStatusMeta(status).label
    : (action && summarize(data)) ||
      data.description ||
      (data.label && data.label !== action?.label && action?.label) ||
      (action?.description ?? "Choose an action")

  const height = getNodeHeight(data)

  const handleClass =
    "size-2 border-0 bg-(--xy-edge-stroke) shadow-[0_0_0_2px_var(--surface)] after:absolute after:-inset-1.75 after:rounded-full hover:bg-info [&.connectingfrom]:bg-info [&.connectingto]:bg-info"

  return (
    <div
      style={{ width: NODE_WIDTH, height }}
      className={cn(
        "relative flex flex-col justify-center rounded-[1.3rem] border border-tint-foreground/5 px-4 py-3.5 text-tint-foreground shadow-xs transition-[box-shadow,border-color] hover:border-tint-foreground/25 hover:shadow-md",
        action
          ? stepStyle(data.provider, actionId).tint
          : "border-[1.5px] border-dashed border-muted-foreground bg-card text-foreground",
        selected &&
          "border-info ring-2 ring-info/60 ring-offset-3 ring-offset-surface",
        status === "ERROR" && "border-destructive ring-3 ring-destructive/25",
        issue && !selected && "border-destructive/60",
        disabled && "opacity-55 grayscale-[.65]"
      )}
    >
      {!isTrigger && (
        <Handle
          type="target"
          position={Position.Left}
          isConnectable={!status}
          className={handleClass}
        />
      )}
      <div className="flex items-center gap-2 text-[13px]">
        <span className="grid size-8 place-items-center rounded-[0.7rem] bg-tint-surface [&_svg]:size-4.5">
          {action ? (
            <ActionIcon provider={data.provider} actionId={actionId} />
          ) : (
            <Plus />
          )}
        </span>
        {kind}
        {status ? (
          <span
            title={getStatusMeta(status).label}
            className={cn(
              "ml-auto size-2.5 rounded-full ring-3 ring-tint-surface",
              getStatusMeta(status).dot,
              isActiveStatus(status) && "animate-pulse"
            )}
          />
        ) : issue ? (
          <span title={issue} className="ml-auto flex items-center">
            <CircleAlert
              aria-label={issue}
              className="size-4 text-destructive"
            />
          </span>
        ) : disabled ? (
          <EyeOff aria-label="Disabled" className="ml-auto size-4" />
        ) : null}
      </div>
      <strong
        title={name}
        className="mt-2.5 mb-0.5 truncate text-[1.2rem] leading-tight font-medium tracking-[-0.038em]"
      >
        {name}
      </strong>
      <small className="truncate text-[13px] opacity-75">{summary}</small>

      {outputHandles ? (
        outputHandles.map((output, index) => {
          const topPercent = `${((index + 1) / (outputHandles.length + 1)) * 100}%`
          const connected = edges.some(
            (edge) =>
              edge.source === id && (edge.sourceHandle ?? null) === output.id
          )
          return (
            <Handle
              key={output.id}
              id={output.id}
              type="source"
              position={Position.Right}
              isConnectable={!status}
              style={{ top: topPercent }}
              className={cn(
                handleClass,
                output.tone === "success" && "bg-success",
                output.tone === "destructive" && "bg-destructive",
                output.tone === "info" && "bg-info"
              )}
            >
              {!connected && (
                <span
                  className={cn(
                    "pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 rounded-full border bg-card px-1.5 py-0.5 text-[10px] leading-none font-medium whitespace-nowrap shadow-xs",
                    output.tone === "success" &&
                      "border-success/30 text-success",
                    output.tone === "destructive" &&
                      "border-destructive/30 text-destructive",
                    output.tone === "info" && "border-info/30 text-info",
                    (!output.tone || output.tone === "default") &&
                      "text-muted-foreground"
                  )}
                >
                  {output.label}
                </span>
              )}
            </Handle>
          )
        })
      ) : (
        <Handle
          type="source"
          position={Position.Right}
          isConnectable={!status}
          className={handleClass}
        />
      )}

      {terminal && (
        <DropdownMenu>
          <DropdownMenuTrigger
            aria-label={`Add step after ${name}`}
            onClick={(event) => event.stopPropagation()}
            render={
              <Button
                variant="outline"
                size="icon-sm"
                className="nodrag nopan absolute top-1/2 left-[calc(100%+1.5rem)] -translate-y-1/2 bg-card text-muted-foreground shadow-xs before:pointer-events-none before:absolute before:right-full before:w-5 before:border-t before:border-(--xy-edge-stroke) hover:bg-primary hover:text-primary-foreground data-popup-open:bg-primary data-popup-open:text-primary-foreground"
              />
            }
          >
            <Plus />
          </DropdownMenuTrigger>
          <DropdownMenuContent
            sideOffset={10}
            className="nodrag nopan w-64"
            onClick={(event) => event.stopPropagation()}
          >
            <ActionMenuItems
              mode="actions"
              hasWebhookTrigger={hasWebhookTrigger}
              onSelect={(choice) => append(choice, id)}
            />
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </div>
  )
})
