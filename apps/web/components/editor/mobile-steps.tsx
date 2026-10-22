"use client"

import { useEffect, useRef } from "react"
import { useAtomValue, useSetAtom } from "jotai"
import { ChevronDown, ChevronRight, CircleAlert, Plus } from "lucide-react"
import {
  findNodeAction,
  getActionId,
  getNodeDisplayName,
  getNodeOutputHandles,
} from "@n8n/actions"
import { cn } from "@/lib/utils"
import { ActionIcon, stepStyle } from "@/components/action-icon"
import { Button } from "@/components/ui/button"
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from "@/components/ui/item"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  edgesAtom,
  hasWebhookTriggerAtom,
  inspectorOpenAtom,
  nodesAtom,
  problemsAtom,
  selectNodeAtom,
} from "@/store/workflow-store"
import type { WorkflowNode } from "@/lib/workflow"
import { ActionMenuItems, type ActionChoice } from "./action-menu"

const stepTitle = (node: WorkflowNode) =>
  getNodeDisplayName(node.data) || "New step"

export function MobileSteps({
  append,
}: {
  append: (choice: ActionChoice, sourceId: string) => void
}) {
  const nodes = useAtomValue(nodesAtom)
  const edges = useAtomValue(edgesAtom)
  const select = useSetAtom(selectNodeAtom)
  const open = useSetAtom(inspectorOpenAtom)
  const problems = useAtomValue(problemsAtom).nodeProblems
  const hasWebhookTrigger = useAtomValue(hasWebhookTriggerAtom)
  const list = useRef<HTMLOListElement>(null)
  const selected = nodes.find((n) => n.selected)?.id
  useEffect(() => {
    list.current
      ?.querySelector("[aria-current=true]")
      ?.scrollIntoView({ block: "nearest" })
  }, [selected])
  // Only draw a connector for a direct path. Label branches and joins explicitly.
  const sorted = [...nodes].sort(
    (a, b) => a.position.x - b.position.x || a.position.y - b.position.y
  )
  const names = new Map(nodes.map((n) => [n.id, stepTitle(n)]))
  const nodesById = new Map(nodes.map((n) => [n.id, n]))
  const edgeSourceLabel = (edge: (typeof edges)[number]) => {
    const sourceName = names.get(edge.source) ?? edge.source
    if (!edge.sourceHandle) return sourceName
    const handle = getNodeOutputHandles(nodesById.get(edge.source)?.data)?.find(
      (item) => item.id === edge.sourceHandle
    )
    return handle ? `${sourceName} (${handle.label})` : sourceName
  }
  return (
    <ol
      ref={list}
      aria-label="Workflow steps"
      className="absolute inset-x-0 top-16 bottom-20 flex flex-col gap-4.5 overflow-auto overscroll-contain px-3.5 py-3 min-[381px]:px-4.5"
    >
      {sorted.map((node, index) => {
        const { provider, enabled } = node.data
        const actionId = getActionId(node.data)
        const action = findNodeAction(node.data)
        const inputs = edges.filter((e) => e.target === node.id)
        const outputs = edges.filter((e) => e.source === node.id)
        const outputHandles = getNodeOutputHandles(node.data)
        const canAppend = outputHandles
          ? outputHandles.some(
              (handle) =>
                !outputs.some((edge) => edge.sourceHandle === handle.id)
            )
          : outputs.length === 0
        const linked =
          inputs.length === 1 &&
          inputs[0]!.source === sorted[index - 1]?.id &&
          edges.filter((e) => e.source === inputs[0]!.source).length === 1
        const name = stepTitle(node)
        return (
          <li key={node.id} className="relative mx-auto w-full max-w-122">
            {linked && (
              <ChevronDown
                aria-hidden="true"
                className="absolute -top-4.5 left-6.5 size-4.5"
              />
            )}
            {inputs.length > 0 && !linked && (
              <p className="mx-2 mb-1.5 text-xs wrap-anywhere text-muted-foreground">
                From {inputs.map(edgeSourceLabel).join(", ")}
              </p>
            )}
            <Item
              className={cn(
                "relative rounded-[1.3rem] text-tint-foreground",
                stepStyle(provider, actionId).tint,
                node.selected && "ring-2 ring-info/60"
              )}
            >
              <ItemMedia className="size-9 rounded-xl bg-tint-surface">
                <ActionIcon provider={provider} actionId={actionId} />
              </ItemMedia>
              <ItemContent className="min-w-0">
                <ItemTitle className="text-lg tracking-[-0.035em]">
                  <button
                    type="button"
                    aria-current={node.selected ?? false}
                    className="truncate text-left after:absolute after:inset-0"
                    onClick={() => {
                      select(node.id)
                      open(true)
                    }}
                  >
                    {name}
                  </button>
                </ItemTitle>
                <ItemDescription className="truncate text-tint-foreground/70">
                  {enabled === false
                    ? "Disabled"
                    : action?.label === name
                      ? action.description
                      : (action?.label ?? "Choose an action")}
                </ItemDescription>
              </ItemContent>
              <ItemActions>
                {problems.has(node.id) ? (
                  <CircleAlert className="size-4 text-destructive" />
                ) : (
                  <ChevronRight className="size-4" />
                )}
                {canAppend && (
                  <DropdownMenu>
                    <DropdownMenuTrigger
                      aria-label={`Add step after ${name}`}
                      render={
                        <Button
                          size="icon"
                          variant="ghost"
                          className="relative bg-tint-surface hover:bg-tint-surface"
                        />
                      }
                    >
                      <Plus />
                    </DropdownMenuTrigger>
                    <DropdownMenuContent className="w-64">
                      <ActionMenuItems
                        mode="actions"
                        hasWebhookTrigger={hasWebhookTrigger}
                        onSelect={(choice) => append(choice, node.id)}
                      />
                    </DropdownMenuContent>
                  </DropdownMenu>
                )}
              </ItemActions>
            </Item>
          </li>
        )
      })}
    </ol>
  )
}
