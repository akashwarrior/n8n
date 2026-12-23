"use client"

import { useReactFlow, useViewport } from "@xyflow/react"
import { useAtomValue, useSetAtom } from "jotai"
import {
  ChevronDown,
  ChevronRight,
  Layers,
  Minus,
  Plus,
  Scan,
  History,
} from "lucide-react"
import useSWR from "swr"
import { getActionId, getNodeDisplayName } from "@n8n/actions"
import { ActionTile } from "@/components/action-icon"
import { Button } from "@/components/ui/button"
import { ButtonGroup } from "@/components/ui/button-group"
import { StatusDot } from "@/components/status-badge"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { fetcher, type ExecutionItem } from "@/lib/api-client"
import { getStatusMeta, isActiveStatus } from "@/lib/executions"
import { formatRelative } from "@/lib/format"
import type { Page } from "@/lib/pagination"
import { FIT_VIEW_OPTIONS, type WorkflowNode } from "@/lib/workflow"
import {
  inspectorOpenAtom,
  nodesAtom,
  selectNodeAtom,
  switchTabAtom,
  workflowIdAtom,
} from "@/store/workflow-store"

/** A pill floating over the canvas. */
const FLOATING = "h-10 rounded-4xl bg-card text-[13px] shadow-sm"

export function StepPicker({
  focusStep,
}: {
  focusStep: (node: WorkflowNode) => void
}) {
  const nodes = useAtomValue(nodesAtom)
  const select = useSetAtom(selectNodeAtom)
  const open = useSetAtom(inspectorOpenAtom)
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={<Button variant="outline" className={FLOATING} />}
        aria-label="Find a step"
      >
        <Layers data-icon="inline-start" />
        Jump to step
        <ChevronDown data-icon="inline-end" />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="start"
        sideOffset={8}
        className="max-h-[55svh] w-64"
      >
        <DropdownMenuGroup>
          <DropdownMenuLabel>Jump to step</DropdownMenuLabel>
          {nodes.map((node) => {
            const { provider } = node.data
            const actionId = getActionId(node.data)
            const title = getNodeDisplayName(node.data) || "New step"
            return (
              <DropdownMenuItem
                key={node.id}
                label={title}
                onClick={() => {
                  select(node.id)
                  open(true)
                  focusStep(node)
                }}
              >
                <ActionTile provider={provider} actionId={actionId} />
                <span className="truncate">{title}</span>
              </DropdownMenuItem>
            )
          })}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export function LastRun() {
  const workflowId = useAtomValue(workflowIdAtom)
  const switchTab = useSetAtom(switchTabAtom)
  const { data, error } = useSWR<Page<ExecutionItem>>(
    "/api/executions?workflowId=" +
      encodeURIComponent(workflowId) +
      "&limit=1&sort=startedAt&order=desc",
    fetcher,
    {
      refreshInterval: (page) =>
        isActiveStatus(page?.items[0]?.status ?? "") ? 2500 : 30000,
    }
  )
  const last = data?.items[0]
  if (error || !data) return null
  return (
    <Button
      variant="outline"
      className={FLOATING}
      onClick={() => switchTab({ tab: "runs", runId: last?.id ?? null })}
    >
      {last ? (
        <>
          <StatusDot status={last.status} />
          <span className="text-muted-foreground max-md:hidden">Last run</span>
          {getStatusMeta(last.status).label}
          <time className="border-l pl-2.5 text-muted-foreground max-md:hidden">
            {formatRelative(last.startedAt)}
          </time>
        </>
      ) : (
        <>
          <History data-icon="inline-start" />
          No runs yet
        </>
      )}
      <ChevronRight data-icon="inline-end" />
    </Button>
  )
}

export function ZoomControls() {
  const { zoomIn, zoomOut, zoomTo, fitView } = useReactFlow()
  const { zoom } = useViewport()
  return (
    <ButtonGroup
      aria-label="Zoom controls"
      className="rounded-4xl bg-card shadow-sm"
    >
      <Button
        variant="outline"
        size="icon"
        aria-label="Zoom out"
        onClick={() => void zoomOut({ duration: 150 })}
      >
        <Minus />
      </Button>
      <Button
        variant="outline"
        aria-label="Reset zoom"
        title="Reset zoom"
        className="w-14 tabular-nums"
        onClick={() => void zoomTo(1, { duration: 180 })}
      >
        {Math.round(zoom * 100)}%
      </Button>
      <Button
        variant="outline"
        size="icon"
        aria-label="Zoom in"
        onClick={() => void zoomIn({ duration: 150 })}
      >
        <Plus />
      </Button>
      <Button
        variant="outline"
        size="icon"
        aria-label="Fit to screen"
        title="Fit to screen"
        onClick={() => void fitView({ ...FIT_VIEW_OPTIONS, duration: 200 })}
      >
        <Scan />
      </Button>
    </ButtonGroup>
  )
}
