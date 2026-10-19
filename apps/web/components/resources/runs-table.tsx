"use client"

import { Fragment, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { ChevronRight, History, Trash2 } from "lucide-react"
import { cn } from "@/lib/utils"
import { revalidateApi, api, type ExecutionItem } from "@/lib/api-client"
import {
  EXECUTION_STATUSES,
  getStatusMeta,
  isActiveStatus,
} from "@/lib/executions"
import { formatDateTime, formatDuration, formatRelative } from "@/lib/format"
import { Face } from "@/components/illustrations/face"
import { usePaginatedList } from "@/hooks/use-paginated-list"
import { ConfirmDialog } from "@/components/confirm-dialog"
import {
  FilterSelect,
  ListFrame,
  ProjectFilter,
  type SortOption,
} from "@/components/resources/list-frame"
import { StatusDot } from "@/components/status-badge"
import { Button } from "@/components/ui/button"
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemSeparator,
  ItemTitle,
} from "@/components/ui/item"
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"

const SORTS: readonly SortOption[] = [
  { id: "newest", label: "Newest", sort: "startedAt", order: "desc" },
  { id: "oldest", label: "Oldest", sort: "startedAt", order: "asc" },
  { id: "slowest", label: "Slowest", sort: "durationMs", order: "desc" },
]

export function RunsTable({ projectId }: { projectId?: string }) {
  const router = useRouter()
  const list = usePaginatedList<ExecutionItem>({
    endpoint: "/api/executions",
    refreshInterval: (page) =>
      page?.items.some((run) => isActiveStatus(run.status)) ? 2500 : 30000,
    scope: projectId ? { projectId } : undefined,
    initial: { sort: "startedAt", order: "desc" },
  })
  const [deleting, setDeleting] = useState<ExecutionItem | null>(null)

  const remove = async () => {
    if (!deleting) return
    try {
      await api.executions.delete(deleting.id)
      await list.mutate()
      void revalidateApi("/api/analytics", "/api/workflows")
      if (projectId) router.refresh()
      toast.success("Run deleted")
    } catch (error) {
      toast.error("Could not delete the run")
      throw error
    }
  }

  return (
    <>
      <ListFrame
        list={list}
        searchPlaceholder="Search by workflow"
        sorts={SORTS}
        filters={
          <>
            <FilterSelect
              label="Status"
              allLabel="Any status"
              value={list.query.filters.status}
              options={EXECUTION_STATUSES.map((status) => ({
                value: status,
                label: getStatusMeta(status).label,
              }))}
              onChange={(status) => list.setQuery({ filters: { status } })}
            />
            {!projectId && <ProjectFilter list={list} />}
          </>
        }
        empty={
          <Empty>
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <History />
              </EmptyMedia>
              <EmptyTitle>Nothing has run yet</EmptyTitle>
              <EmptyDescription>
                Runs appear here when a workflow starts by hand, on a schedule,
                or from a webhook.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        }
      >
        <RunRows runs={list.items} onDelete={setDeleting} />
      </ListFrame>

      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
        title={`Delete run #${deleting?.id ?? ""}?`}
        description="The run and its step logs are deleted. This cannot be undone."
        confirmLabel="Delete run"
        onConfirm={remove}
      />
    </>
  )
}

export function RunRows({
  runs,
  onDelete,
}: {
  runs: ExecutionItem[]
  onDelete?: (run: ExecutionItem) => void
}) {
  return (
    <ItemGroup className="gap-0">
      {runs.map((run, index) => (
        <Fragment key={run.id}>
          {index > 0 && <ItemSeparator className="my-0" />}
          <Item size="sm" className="relative hover:bg-surface">
            <ItemMedia>
              <Face id={run.workflowId} />
            </ItemMedia>
            <ItemContent className="min-w-0">
              <ItemTitle className="text-[15px]">
                <Link
                  href={`/workflows/${run.workflowId}?tab=runs&run=${run.id}`}
                  className="truncate after:absolute after:inset-0"
                >
                  {run.workflow?.name ?? "Deleted workflow"}
                </Link>
                {onDelete && (
                  <span className="font-normal text-muted-foreground">
                    #{run.id}
                  </span>
                )}
              </ItemTitle>
              <ItemDescription>
                {run.project?.name}
                {!isActiveStatus(run.status) &&
                  ` · ${formatDuration(run.durationMs)}`}
              </ItemDescription>
            </ItemContent>
            <ItemActions className="gap-4">
              <span
                className={cn(
                  "flex items-center gap-2 max-sm:hidden",
                  run.status === "SUCCESS" && "text-success",
                  run.status === "ERROR" && "text-destructive"
                )}
              >
                <StatusDot status={run.status} />
                {getStatusMeta(run.status).label}
              </span>
              <StatusDot status={run.status} className="sm:hidden" />
              <time
                dateTime={new Date(run.startedAt).toISOString()}
                title={formatDateTime(run.startedAt)}
                className="w-24 text-right text-muted-foreground max-sm:w-auto max-sm:text-xs"
              >
                {formatRelative(run.startedAt)}
              </time>
              {onDelete ? (
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Delete run ${run.id}`}
                  disabled={isActiveStatus(run.status)}
                  className="relative text-muted-foreground hover:text-destructive"
                  onClick={() => onDelete(run)}
                >
                  <Trash2 />
                </Button>
              ) : (
                <ChevronRight className="size-4 text-muted-foreground max-sm:hidden" />
              )}
            </ItemActions>
          </Item>
        </Fragment>
      ))}
    </ItemGroup>
  )
}
