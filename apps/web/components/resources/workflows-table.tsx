"use client"

import { Fragment, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import {
  Ellipsis,
  History,
  LayoutGrid,
  List,
  Pencil,
  Plus,
  Star,
  Trash2,
  Workflow,
} from "lucide-react"
import { api, revalidateApi, type WorkflowItem } from "@/lib/api-client"
import { getStatusMeta } from "@/lib/executions"
import { formatDateTime, formatRelative } from "@/lib/format"
import { cn } from "@/lib/utils"
import { usePaginatedList } from "@/hooks/use-paginated-list"
import { StepIcons } from "@/components/action-icon"
import { ConfirmDialog } from "@/components/confirm-dialog"
import { Face, tintOf } from "@/components/illustrations/face"
import { NameDialog } from "@/components/name-dialog"
import {
  ListFrame,
  ProjectFilter,
  type SortOption,
} from "@/components/resources/list-frame"
import { useCreateWorkflow } from "@/components/shell/create-button"
import { StatusDot } from "@/components/status-badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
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
import { Switch } from "@/components/ui/switch"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"

const SORTS: readonly SortOption[] = [
  { id: "updated", label: "Last edited", sort: "updatedAt", order: "desc" },
  { id: "newest", label: "Newest", sort: "createdAt", order: "desc" },
  { id: "nameAsc", label: "Name A–Z", sort: "name", order: "asc" },
  { id: "nameDesc", label: "Name Z–A", sort: "name", order: "desc" },
]

const FILTERS = [
  { value: "all", label: "All" },
  { value: "starred", label: "Starred" },
  { value: "active", label: "Active" },
  { value: "paused", label: "Paused" },
] as const
type Filter = (typeof FILTERS)[number]["value"]

export function WorkflowsTable({ projectId }: { projectId?: string }) {
  const router = useRouter()
  const [view, setView] = useState<"grid" | "list">("grid")
  const [filter, setFilter] = useState<Filter>("all")
  const list = usePaginatedList<WorkflowItem>({
    endpoint: "/api/workflows",
    scope: projectId ? { projectId } : undefined,
    initial: { sort: "updatedAt", order: "desc" },
  })
  const createWorkflow = useCreateWorkflow()
  const [renaming, setRenaming] = useState<WorkflowItem | null>(null)
  const [deleting, setDeleting] = useState<WorkflowItem | null>(null)

  const patchRow = (id: string, patch: Partial<WorkflowItem>) =>
    list.mutate(
      (page) =>
        page && {
          ...page,
          items: page.items.map((row) =>
            row.id === id ? { ...row, ...patch } : row
          ),
        },
      false
    )

  // Optimistic toggles for the active switch and the star.
  const update = async (
    workflow: WorkflowItem,
    patch: Pick<WorkflowItem, "isActive"> | Pick<WorkflowItem, "starred">,
    failure: string
  ) => {
    const previous = Object.fromEntries(
      Object.keys(patch).map((key) => [
        key,
        workflow[key as keyof WorkflowItem],
      ])
    )
    void patchRow(workflow.id, patch)
    try {
      await api.workflows.update(workflow.id, patch)
      await list.mutate()
      void revalidateApi("/api/analytics", "/api/workflows")
    } catch (error) {
      void patchRow(workflow.id, previous)
      toast.error(failure, {
        description: error instanceof Error ? error.message : undefined,
      })
    }
  }

  const rename = async (name: string) => {
    if (!renaming) return
    try {
      await api.workflows.update(renaming.id, { name })
      void patchRow(renaming.id, { name })
      void revalidateApi("/api/workflows", "/api/executions")
    } catch (error) {
      toast.error("Could not rename the workflow")
      throw error
    }
  }

  const remove = async () => {
    if (!deleting) return
    try {
      await api.workflows.delete(deleting.id)
      if (projectId) router.refresh()
      await list.mutate()
      void revalidateApi("/api/")
      toast.success("Workflow deleted")
    } catch (error) {
      toast.error("Could not delete the workflow")
      throw error
    }
  }

  const star = (workflow: WorkflowItem, className?: string) => (
    <Button
      variant="ghost"
      size="icon-sm"
      aria-label={`Star ${workflow.name}`}
      aria-pressed={workflow.starred}
      title={workflow.starred ? "Remove star" : "Star workflow"}
      className={cn(
        "relative text-muted-foreground aria-pressed:text-foreground",
        className
      )}
      onClick={() =>
        update(
          workflow,
          { starred: !workflow.starred },
          "Could not update the star"
        )
      }
    >
      <Star className={cn(workflow.starred && "fill-current")} />
    </Button>
  )

  const options = (workflow: WorkflowItem) => (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            size="icon-sm"
            className="text-muted-foreground"
            aria-label={`${workflow.name} options`}
          />
        }
      >
        <Ellipsis />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-44">
        <DropdownMenuItem
          render={<Link href={`/workflows/${workflow.id}?tab=runs`} />}
        >
          <History />
          Run history
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => setRenaming(workflow)}>
          <Pencil />
          Rename
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          variant="destructive"
          onClick={() => setDeleting(workflow)}
        >
          <Trash2 />
          Delete
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )

  const activeSwitch = (workflow: WorkflowItem) => (
    <label className="flex cursor-pointer items-center gap-2 text-[13px]">
      {workflow.isActive ? "Active" : "Paused"}
      <Switch
        size="sm"
        checked={workflow.isActive}
        aria-label={`${workflow.name} is active`}
        className="data-checked:bg-success"
        onCheckedChange={(checked) =>
          update(
            workflow,
            { isActive: checked },
            "Could not change the workflow status"
          )
        }
      />
    </label>
  )

  return (
    <>
      <ListFrame
        list={list}
        searchPlaceholder="Search workflows"
        sorts={SORTS}
        filters={!projectId && <ProjectFilter list={list} />}
        toolbar={
          <div className="mb-2 flex items-center justify-between gap-2">
            <Tabs
              value={filter}
              onValueChange={(next: Filter) => {
                setFilter(next)
                list.setQuery({
                  filters: {
                    state:
                      next === "active" || next === "paused" ? next : undefined,
                    starred: next === "starred" ? "true" : undefined,
                  },
                })
              }}
            >
              <TabsList aria-label="Filter workflows">
                {FILTERS.map((option) => (
                  <TabsTrigger key={option.value} value={option.value}>
                    {option.label}
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>
            <Tabs value={view} onValueChange={setView}>
              <TabsList aria-label="View">
                <TabsTrigger value="grid" aria-label="Grid">
                  <LayoutGrid />
                </TabsTrigger>
                <TabsTrigger value="list" aria-label="List">
                  <List />
                </TabsTrigger>
              </TabsList>
            </Tabs>
          </div>
        }
        empty={
          <Empty>
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <Workflow />
              </EmptyMedia>
              <EmptyTitle>No workflows yet</EmptyTitle>
              <EmptyDescription>
                A workflow starts with a trigger and runs its steps in order.
              </EmptyDescription>
            </EmptyHeader>
            {projectId && (
              <EmptyContent>
                <Button onClick={() => createWorkflow(projectId)}>
                  <Plus data-icon="inline-start" />
                  New workflow
                </Button>
              </EmptyContent>
            )}
          </Empty>
        }
      >
        {view === "grid" ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 lg:gap-4.5">
            {list.items.map((workflow) => (
              <Card
                key={workflow.id}
                className="relative gap-0 rounded-3xl p-2 pb-0 transition-shadow hover:ring-foreground/25"
              >
                <div
                  className={cn(
                    "relative flex min-h-27 items-end justify-center rounded-2xl p-4 text-tint-foreground max-sm:min-h-20 max-sm:items-center max-sm:justify-start max-sm:gap-5",
                    tintOf(workflow.id).bg
                  )}
                >
                  <Face
                    id={workflow.id}
                    className="absolute top-3 left-4 size-9 -rotate-10 max-sm:static"
                  />
                  <StepIcons steps={workflow.steps} />
                  <div className="absolute top-2 right-2 z-10">
                    {star(
                      workflow,
                      "text-tint-foreground/60 hover:bg-tint-surface aria-pressed:text-tint-foreground"
                    )}
                  </div>
                </div>
                <CardHeader className="gap-0.5 px-3 pt-3 pb-4">
                  <CardTitle className="text-xl font-medium tracking-[-0.035em] wrap-anywhere">
                    <Link
                      href={`/workflows/${workflow.id}`}
                      className="after:absolute after:inset-0 after:rounded-3xl"
                    >
                      {workflow.name}
                    </Link>
                  </CardTitle>
                  <CardDescription className="wrap-anywhere">
                    {workflow.project?.name} · {workflow.steps?.length ?? 0}{" "}
                    {workflow.steps?.length === 1 ? "step" : "steps"}
                  </CardDescription>
                </CardHeader>
                <CardFooter className="relative z-10 mx-3 gap-2 border-t px-0 py-2">
                  <time
                    title={formatDateTime(workflow.updatedAt)}
                    className="mr-auto text-[13px] text-muted-foreground"
                  >
                    {formatRelative(workflow.updatedAt)}
                  </time>
                  {activeSwitch(workflow)}
                  {options(workflow)}
                </CardFooter>
              </Card>
            ))}
          </div>
        ) : (
          <ItemGroup className="gap-0">
            {list.items.map((workflow, index) => (
              <Fragment key={workflow.id}>
                {index > 0 && <ItemSeparator className="my-0" />}
                <Item size="sm" className="relative hover:bg-surface">
                  <ItemMedia>
                    <Face id={workflow.id} />
                  </ItemMedia>
                  <ItemContent className="min-w-0">
                    <ItemTitle className="text-[15px]">
                      <Link
                        href={`/workflows/${workflow.id}`}
                        className="truncate after:absolute after:inset-0"
                      >
                        {workflow.name}
                      </Link>
                    </ItemTitle>
                    <ItemDescription>
                      {workflow.project?.name} ·{" "}
                      {formatRelative(workflow.updatedAt)}
                    </ItemDescription>
                  </ItemContent>
                  <StepIcons
                    steps={workflow.steps}
                    className="flex-1 max-lg:hidden [&>span]:bg-muted"
                  />
                  <ItemActions className="relative">
                    <span className="flex w-28 items-center gap-2 text-[13px] max-md:hidden">
                      {workflow.lastExecution ? (
                        <>
                          <StatusDot status={workflow.lastExecution.status} />
                          {getStatusMeta(workflow.lastExecution.status).label}
                        </>
                      ) : (
                        "Never run"
                      )}
                    </span>
                    <span className="max-sm:hidden">
                      {activeSwitch(workflow)}
                    </span>
                    {star(workflow)}
                    {options(workflow)}
                  </ItemActions>
                </Item>
              </Fragment>
            ))}
          </ItemGroup>
        )}
      </ListFrame>
      <NameDialog
        open={renaming !== null}
        onOpenChange={(open) => !open && setRenaming(null)}
        title="Rename workflow"
        initialName={renaming?.name}
        onSubmit={rename}
      />
      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
        title={`Delete ${deleting?.name ?? "workflow"}?`}
        description="The workflow and its run history are deleted. This cannot be undone."
        confirmLabel="Delete workflow"
        onConfirm={remove}
      />
    </>
  )
}
