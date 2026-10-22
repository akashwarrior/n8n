"use client"

import { useRef, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useAtomValue, useSetAtom } from "jotai"
import { toast } from "sonner"
import {
  Check,
  Workflow,
  History,
  ChevronLeft,
  ChevronsUpDown,
  CircleAlert,
  Ellipsis,
  Play,
  Star,
  Trash2,
} from "lucide-react"
import { api, revalidateApi } from "@/lib/api-client"
import { cn } from "@/lib/utils"
import { ConfirmDialog } from "@/components/confirm-dialog"
import { Face, tintOf } from "@/components/illustrations/face"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Spinner } from "@/components/ui/spinner"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import {
  autosaveAtom,
  checkWorkflowAtom,
  hasUnsavedChangesAtom,
  isGeneratingAtom,
  nodesAtom,
  saveErrorAtom,
  switchTabAtom,
  tabAtom,
  triggerAtom,
  type EditorTab,
} from "@/store/workflow-store"

export type EditorWorkflow = {
  id: string
  name: string
  isActive: boolean
  starred: boolean
  project: { id: string; name: string }
}

export function EditorHeader({ workflow }: { workflow: EditorWorkflow }) {
  const router = useRouter()
  const tab = useAtomValue(tabAtom)
  const hasUnsavedChanges = useAtomValue(hasUnsavedChangesAtom)
  const autosave = useSetAtom(autosaveAtom)
  const checkWorkflow = useSetAtom(checkWorkflowAtom)
  const setTab = useSetAtom(switchTabAtom)
  const [name, setName] = useState(workflow.name)
  const [savedName, setSavedName] = useState(workflow.name)
  const [isActive, setIsActive] = useState(workflow.isActive)
  const [starred, setStarred] = useState(workflow.starred)
  const [confirmDelete, setConfirmDelete] = useState(false)

  const beforeLeave = (event: { preventDefault: () => void }) => {
    if (!hasUnsavedChanges) return
    event.preventDefault()
    void autosave({ immediate: true, throwOnError: true })?.then(
      () => router.push(`/projects/${workflow.project.id}`),
      (error: Error) =>
        toast.error("Could not save the workflow", {
          description: error.message,
        })
    )
  }

  const cancelRename = useRef(false)
  const commitName = async () => {
    if (cancelRename.current) {
      cancelRename.current = false
      setName(savedName)
      return
    }
    const next = name.trim()
    if (!next || next === savedName) {
      setName(savedName)
      return
    }
    try {
      await api.workflows.update(workflow.id, { name: next })
      setName((current) => (current === name ? next : current))
      setSavedName(next)
      void revalidateApi("/api/workflows", "/api/executions", "/api/analytics")
    } catch {
      setName((current) => (current === name ? savedName : current))
      toast.error("Could not rename the workflow")
    }
  }

  const changeActive = async (next: boolean) => {
    if (next === isActive) return

    if (next && !checkWorkflow("activating")) return

    setIsActive(next)
    try {
      if (next && hasUnsavedChanges) {
        await autosave({ immediate: true, throwOnError: true })
      }
      await api.workflows.update(workflow.id, { isActive: next })
      if (!next && hasUnsavedChanges) void autosave({ immediate: true })
      void revalidateApi("/api/workflows", "/api/analytics")
      toast.success(next ? "Workflow activated" : "Workflow paused")
    } catch (error) {
      setIsActive(!next)
      toast.error("Could not change the workflow status", {
        description: error instanceof Error ? error.message : undefined,
      })
    }
  }

  const toggleStar = async () => {
    setStarred(!starred)
    try {
      await api.workflows.update(workflow.id, { starred: !starred })
      void revalidateApi("/api/workflows")
    } catch {
      setStarred(starred)
      toast.error("Could not update the star")
    }
  }

  const deleteWorkflow = async () => {
    try {
      await api.workflows.delete(workflow.id)
      void revalidateApi(
        "/api/workflows",
        "/api/analytics",
        "/api/executions",
        "/api/projects"
      )
      toast.success("Workflow deleted")
      router.replace(`/projects/${workflow.project.id}`)
    } catch (error) {
      toast.error("Could not delete the workflow")
      throw error
    }
  }

  return (
    <header className="grid shrink-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 gap-y-2 border-b bg-background px-2 py-2.5 md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] md:px-4 md:py-3.5">
      <div className="flex min-w-0 items-center gap-1">
        <Tooltip>
          <TooltipTrigger
            render={
              <Button
                variant="ghost"
                size="icon-sm"
                nativeButton={false}
                render={
                  <Link
                    onNavigate={beforeLeave}
                    href={`/projects/${workflow.project.id}`}
                    aria-label="Back to project"
                  />
                }
              />
            }
          >
            <ChevronLeft />
          </TooltipTrigger>
          <TooltipContent>{workflow.project.name}</TooltipContent>
        </Tooltip>
        <span
          className={cn(
            "mr-1 hidden size-10 shrink-0 place-items-center rounded-2xl sm:grid",
            tintOf(workflow.id).bg
          )}
        >
          <Face id={workflow.id} className="size-7" />
        </span>
        <div className="min-w-0">
          <Input
            value={name}
            maxLength={255}
            aria-label="Workflow name"
            spellCheck={false}
            onChange={(event) => setName(event.target.value)}
            onBlur={commitName}
            onKeyDown={(event) => {
              if (event.key === "Enter") event.currentTarget.blur()
              if (event.key === "Escape") {
                cancelRename.current = true
                event.currentTarget.blur()
              }
            }}
            className="field-sizing-content h-7 w-auto max-w-full min-w-12 truncate border-transparent bg-transparent px-1.5 text-base font-medium tracking-[-0.035em] shadow-none hover:border-input focus-visible:border-ring md:text-[17px] dark:bg-transparent"
          />
          <div className="flex items-center gap-1.5 px-1.5 text-xs text-muted-foreground">
            <Link
              className="truncate hover:underline"
              onNavigate={beforeLeave}
              href={`/projects/${workflow.project.id}`}
            >
              {workflow.project.name}
            </Link>
            <StepCount />
          </div>
        </div>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={`Star ${savedName}`}
          aria-pressed={starred}
          title={starred ? "Remove star" : "Star workflow"}
          className="text-muted-foreground aria-pressed:text-foreground"
          onClick={toggleStar}
        >
          <Star className={cn(starred && "fill-current")} />
        </Button>
      </div>

      <Tabs
        value={tab}
        onValueChange={(value: EditorTab) => setTab(value)}
        className="row-start-2 md:col-start-2 md:row-start-1"
      >
        <TabsList className="h-9 bg-muted md:h-10">
          <TabsTrigger value="editor" className="px-4 md:px-5">
            <Workflow className="max-[380px]:hidden" />
            Editor
          </TabsTrigger>
          <TabsTrigger value="runs" className="px-4 md:px-5">
            <History className="max-[380px]:hidden" />
            Runs
          </TabsTrigger>
        </TabsList>
      </Tabs>

      <div className="contents md:col-start-3 md:row-start-1 md:flex md:items-center md:justify-end md:gap-1">
        <div className="col-start-2 row-start-2 flex items-center justify-end gap-1">
          <SaveStatus />
          <ActivationMenu isActive={isActive} onChange={changeActive} />
        </div>
        <div className="col-start-2 row-start-1 flex items-center justify-end gap-1">
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label="Workflow options"
                />
              }
            >
              <Ellipsis />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48">
              <DropdownMenuItem
                render={
                  <Link
                    onNavigate={beforeLeave}
                    href={`/projects/${workflow.project.id}`}
                  />
                }
              >
                Open project
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                variant="destructive"
                onClick={() => setConfirmDelete(true)}
              >
                <Trash2 />
                Delete workflow
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <RunButton
            workflowId={workflow.id}
            onQueued={(runId) => setTab({ tab: "runs", runId })}
          />
        </div>
      </div>
      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title={`Delete ${savedName}?`}
        description="The workflow and its run history are deleted. This cannot be undone."
        confirmLabel="Delete workflow"
        onConfirm={deleteWorkflow}
      />
    </header>
  )
}

function StepCount() {
  const count = useAtomValue(nodesAtom).length
  return (
    <span className="shrink-0">
      · {count} {count === 1 ? "step" : "steps"}
    </span>
  )
}

function ActivationMenu({
  isActive,
  onChange,
}: {
  isActive: boolean
  onChange: (isActive: boolean) => void
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            size="sm"
            aria-label="Workflow status"
            className="gap-1.5 font-normal"
          />
        }
      >
        <span
          className={cn(
            "size-1.5 rounded-full",
            isActive ? "bg-success" : "bg-muted-foreground/50"
          )}
        />
        {isActive ? "Active" : "Paused"}
        <ChevronsUpDown className="size-3 text-muted-foreground" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        <DropdownMenuRadioGroup
          value={isActive ? "active" : "paused"}
          onValueChange={(value: string) => onChange(value === "active")}
        >
          <DropdownMenuRadioItem value="active" className="items-start">
            <div>
              <p>Active</p>
              <p className="text-xs text-muted-foreground">
                Schedules and webhooks start runs automatically.
              </p>
            </div>
          </DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="paused" className="items-start">
            <div>
              <p>Paused</p>
              <p className="text-xs text-muted-foreground">
                Only runs when you press Run in the editor.
              </p>
            </div>
          </DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function SaveStatus() {
  const hasUnsavedChanges = useAtomValue(hasUnsavedChangesAtom)
  const saveError = useAtomValue(saveErrorAtom)
  const autosave = useSetAtom(autosaveAtom)

  if (saveError) {
    return (
      <Tooltip>
        <TooltipTrigger
          render={
            <Button
              variant="ghost"
              size="xs"
              className="text-destructive hover:text-destructive"
              onClick={() => void autosave({ immediate: true })}
            />
          }
        >
          <CircleAlert />
          Not saved · Retry
        </TooltipTrigger>
        <TooltipContent>{saveError}</TooltipContent>
      </Tooltip>
    )
  }

  return (
    <span
      aria-live="polite"
      className="hidden items-center gap-1.5 px-2 text-xs text-muted-foreground lg:flex"
    >
      {hasUnsavedChanges ? (
        <Spinner className="size-3" />
      ) : (
        <Check className="size-3.5" />
      )}
      {hasUnsavedChanges ? "Saving" : "Saved"}
    </span>
  )
}

function RunButton({
  workflowId,
  onQueued,
}: {
  workflowId: string
  onQueued: (runId: number) => void
}) {
  const trigger = useAtomValue(triggerAtom)
  const hasUnsavedChanges = useAtomValue(hasUnsavedChangesAtom)
  const isGenerating = useAtomValue(isGeneratingAtom)
  const autosave = useSetAtom(autosaveAtom)
  const checkWorkflow = useSetAtom(checkWorkflowAtom)
  const [running, setRunning] = useState(false)

  const run = async () => {
    if (running || !checkWorkflow("running")) return
    setRunning(true)
    try {
      if (hasUnsavedChanges) {
        await autosave({ immediate: true, throwOnError: true })
      }
      const execution = await api.executions.create({ workflowId })
      void revalidateApi("/api/analytics", "/api/executions", "/api/workflows")
      toast.success(`Run #${execution.id} started`, {
        action: { label: "View", onClick: () => onQueued(execution.id) },
      })
    } catch (error) {
      toast.error("The workflow could not be run", {
        description: error instanceof Error ? error.message : undefined,
      })
    } finally {
      setRunning(false)
    }
  }

  if (!trigger) {
    return (
      <Tooltip>
        <TooltipTrigger render={<span tabIndex={0} />}>
          <Button size="lg" disabled>
            <Play data-icon="inline-start" />
            Run
          </Button>
        </TooltipTrigger>
        <TooltipContent>Add a trigger to run this workflow</TooltipContent>
      </Tooltip>
    )
  }

  return (
    <Button size="lg" disabled={running || isGenerating} onClick={run}>
      {running ? (
        <Spinner data-icon="inline-start" />
      ) : (
        <Play data-icon="inline-start" className="fill-current" />
      )}
      Run
    </Button>
  )
}
