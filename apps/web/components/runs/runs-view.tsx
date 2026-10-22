"use client"

import { useMemo, useState } from "react"
import { useAtomValue, useSetAtom } from "jotai"
import useSWR from "swr"
import useSWRInfinite from "swr/infinite"
import { toast } from "sonner"
import { ArrowLeft, RotateCw, Trash2 } from "lucide-react"
import type { Execution, NodeExecution } from "@n8n/db"
import { api, fetcher, revalidateApi } from "@/lib/api-client"
import { getStatusMeta, isActiveStatus } from "@/lib/executions"
import { formatDateTime, formatDuration, formatRelative } from "@/lib/format"
import type { Page } from "@/lib/pagination"
import { cn } from "@/lib/utils"
import { listKey } from "@/hooks/use-paginated-list"
import { ConfirmDialog } from "@/components/confirm-dialog"
import { SectionArt } from "@/components/illustrations/scenes"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty"
import { StatusBadge, StatusDot } from "@/components/status-badge"
import { Button } from "@/components/ui/button"
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemTitle,
} from "@/components/ui/item"
import { Skeleton } from "@/components/ui/skeleton"
import { RunGraph } from "@/components/runs/run-graph"
import { RunLogs } from "@/components/runs/run-logs"
import { activeRunIdAtom, switchTabAtom } from "@/store/workflow-store"

type RunRow = Execution & { workflow: { name: string } }
type RunWithSteps = RunRow & { steps: NodeExecution[] }

const POLL_MS = 2500
const DETAIL_POLL_MS = 1500
const LIST_PARAMS = {
  limit: 20,
  sort: "startedAt",
  order: "desc",
} as const

export function RunsView({ workflowId }: { workflowId: string }) {
  const {
    data: pages,
    error,
    isValidating: validating,
    mutate,
    setSize,
  } = useSWRInfinite<Page<RunRow>>(
    (index, previous) =>
      previous && !previous.hasMore
        ? null
        : listKey(
            "/api/executions",
            { ...LIST_PARAMS, filters: {} },
            index + 1,
            {
              workflowId,
            }
          ),
    fetcher,
    {
      revalidateAll: true,
      refreshInterval: (latestPages) =>
        !latestPages ||
        latestPages.some((page) =>
          page.items.some((run) => isActiveStatus(run.status))
        )
          ? POLL_MS
          : 30_000,
    }
  )
  const runs = useMemo(
    () => pages?.flatMap((page) => page.items) ?? [],
    [pages]
  )
  const hasMore = pages?.at(-1)?.hasMore ?? false
  const loadMore = () => void setSize((size) => size + 1)

  const activeRunId = useAtomValue(activeRunIdAtom)
  const switchTab = useSetAtom(switchTabAtom)
  const [mobileDetail, setMobileDetail] = useState(activeRunId !== null)
  const [confirmDelete, setConfirmDelete] = useState(false)

  const selectRun = (runId: number | null) => {
    switchTab({ tab: "runs", runId })
  }

  // If deep-linked to a run not on page 1, still load it via the detail endpoint.
  const listedSelected =
    runs.find((run) => run.id === activeRunId) ??
    (activeRunId === null ? runs[0] : undefined) ??
    null
  const selectedId = listedSelected?.id ?? activeRunId ?? null

  const { data: detail, error: detailError } = useSWR<RunWithSteps>(
    selectedId
      ? `/api/executions/${selectedId}?workflowId=${encodeURIComponent(workflowId)}`
      : null,
    fetcher,
    {
      refreshInterval: (latest) =>
        !latest || isActiveStatus(latest.status) ? DETAIL_POLL_MS : 0,
    }
  )

  const selected = detailError ? null : (detail ?? listedSelected)

  const deleteRun = async () => {
    if (!selected) return
    try {
      await api.executions.delete(selected.id)
      selectRun(null)
      setMobileDetail(false)
      await mutate()
      void revalidateApi("/api/analytics", "/api/workflows", "/api/executions")
      toast.success(`Run #${selected.id} deleted`)
    } catch (deleteError) {
      toast.error(
        deleteError instanceof Error
          ? deleteError.message
          : "Could not delete the run"
      )
      throw deleteError
    }
  }

  if (!error && pages && runs.length === 0 && !selectedId) {
    return <NoRuns />
  }

  return (
    <div className="flex min-h-0 min-w-0 flex-1">
      <aside
        className={cn(
          "flex w-full shrink-0 flex-col border-r bg-background md:w-72",
          mobileDetail && "hidden md:flex"
        )}
      >
        <div className="flex h-16 shrink-0 items-center justify-between px-5">
          <h2 className="text-title">
            Run <em>history.</em>
          </h2>
          <Button
            variant="ghost"
            size="icon-xs"
            aria-label="Refresh runs"
            onClick={() => void mutate()}
          >
            <RotateCw />
          </Button>
        </div>
        <div className="flex-1 overflow-y-auto">
          {error ? (
            <p className="p-4 text-sm text-destructive">
              Runs could not be loaded.
            </p>
          ) : (
            <ItemGroup className="gap-1 px-3 pb-3">
              {runs.map((run) => (
                <Item
                  key={run.id}
                  size="sm"
                  aria-current={run.id === selected?.id}
                  className="hover:bg-muted aria-current:bg-accent aria-current:text-accent-foreground"
                  render={
                    <button
                      type="button"
                      className="text-left"
                      onClick={() => {
                        selectRun(run.id)
                        setMobileDetail(true)
                      }}
                    />
                  }
                >
                  <ItemMedia>
                    <StatusDot status={run.status} />
                  </ItemMedia>
                  <ItemContent className="gap-0">
                    <ItemTitle>Run #{run.id}</ItemTitle>
                    <ItemDescription
                      className="text-xs"
                      title={formatDateTime(run.startedAt)}
                    >
                      {getStatusMeta(run.status).label} ·{" "}
                      {formatRelative(run.startedAt)}
                    </ItemDescription>
                  </ItemContent>
                  <ItemActions className="text-xs text-muted-foreground tabular-nums">
                    {isActiveStatus(run.status)
                      ? "…"
                      : formatDuration(run.durationMs)}
                  </ItemActions>
                </Item>
              ))}
              {validating &&
                [0, 1, 2].map((index) => (
                  <Skeleton key={index} className="h-14 rounded-2xl" />
                ))}
            </ItemGroup>
          )}
          {hasMore && !validating && (
            <div className="p-3">
              <Button
                variant="outline"
                size="sm"
                className="w-full"
                onClick={loadMore}
              >
                Load older runs
              </Button>
            </div>
          )}
        </div>
      </aside>

      <section
        className={cn(
          "min-w-0 flex-1 flex-col",
          mobileDetail ? "flex" : "hidden md:flex"
        )}
      >
        {selected ? (
          <>
            <header className="flex min-h-16 shrink-0 flex-wrap items-center gap-x-3 gap-y-1 border-b bg-background px-3 py-3 sm:px-5">
              <Button
                variant="ghost"
                size="icon-xs"
                className="md:hidden"
                aria-label="Back to runs"
                onClick={() => setMobileDetail(false)}
              >
                <ArrowLeft />
              </Button>
              <h3 className="text-[17px] tracking-[-0.03em]">
                Run #{selected.id}
              </h3>
              <StatusBadge status={selected.status} />
              <dl className="flex gap-4 text-xs text-muted-foreground max-md:order-last max-md:w-full max-md:px-2">
                <div className="flex gap-1.5">
                  <dt>Started</dt>
                  <dd className="text-foreground tabular-nums">
                    {formatDateTime(selected.startedAt)}
                  </dd>
                </div>
                {!isActiveStatus(selected.status) && (
                  <div className="flex gap-1.5">
                    <dt>Took</dt>
                    <dd className="text-foreground tabular-nums">
                      {formatDuration(selected.durationMs)}
                    </dd>
                  </div>
                )}
              </dl>
              <Button
                variant="ghost"
                size="sm"
                aria-label="Delete run"
                className="ml-auto text-muted-foreground hover:text-destructive"
                disabled={isActiveStatus(selected.status)}
                onClick={() => setConfirmDelete(true)}
              >
                <Trash2 data-icon="inline-start" />
                <span className="hidden sm:inline">Delete run</span>
              </Button>
            </header>
            <RunDetail key={selected.id} detail={detail} />
            <ConfirmDialog
              open={confirmDelete}
              onOpenChange={setConfirmDelete}
              title={`Delete run #${selected.id}?`}
              description="Its step inputs, outputs and errors are removed. This cannot be undone."
              confirmLabel="Delete run"
              onConfirm={deleteRun}
            />
          </>
        ) : detailError ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
            <p className="text-sm text-destructive">
              {detailError instanceof Error
                ? detailError.message
                : "This run could not be found."}
            </p>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                selectRun(runs[0]?.id ?? null)
                setMobileDetail(false)
              }}
            >
              {runs[0] ? "View latest run" : "Back to runs"}
            </Button>
          </div>
        ) : (
          <div className="flex flex-1 items-center justify-center">
            <Skeleton className="h-40 w-2/3" />
          </div>
        )}
      </section>
    </div>
  )
}

function RunDetail({ detail }: { detail: RunWithSteps | undefined }) {
  const [stepId, setStepId] = useState<string | null>(null)
  const steps = useMemo(() => detail?.steps ?? [], [detail])

  // Default to the step that failed, else the last one that ran.
  const fallback = useMemo(
    () =>
      steps.find((step) => step.status === "ERROR") ??
      [...steps]
        .reverse()
        .find(
          (step) => step.status !== "PENDING" && step.status !== "SKIPPED"
        ) ??
      steps[0],
    [steps]
  )
  const step = steps.find((item) => item.nodeId === stepId) ?? fallback ?? null

  if (detail && steps.length === 0) {
    return (
      <p className="flex flex-1 items-center justify-center text-sm text-muted-foreground">
        {isActiveStatus(detail.status)
          ? "Waiting for the executor…"
          : "This run never reached the executor."}
      </p>
    )
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <RunGraph
        steps={steps}
        selectedStepId={step?.nodeId ?? null}
        onSelect={setStepId}
      />
      <RunLogs steps={steps} selected={step} onSelect={setStepId} />
    </div>
  )
}

function NoRuns() {
  const switchTab = useSetAtom(switchTabAtom)
  return (
    <Empty>
      <EmptyHeader>
        <SectionArt section="runs" className="mb-3.5 w-41" />
        <EmptyTitle className="text-4xl leading-tight font-medium tracking-[-0.05em]">
          No runs <em className="font-serif font-normal italic">yet.</em>
        </EmptyTitle>
        <EmptyDescription>
          Press Run, call the webhook, or wait for the schedule. Every run is
          recorded here step by step.
        </EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <Button size="lg" variant="outline" onClick={() => switchTab("editor")}>
          Back to the editor
        </Button>
      </EmptyContent>
    </Empty>
  )
}
