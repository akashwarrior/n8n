"use client"

import { useEffect, useRef, useState } from "react"
import { useReactFlow } from "@xyflow/react"
import { useAtom, useAtomValue, useSetAtom } from "jotai"
import { experimental_useObject as useObject } from "@ai-sdk/react"
import { ArrowUp, Sparkles, Square } from "lucide-react"
import { toast } from "sonner"
import {
  applyWorkflowPatch,
  getNodeDisplayName,
  isCompletePatchOp,
  type WorkflowDraftPayload,
  type WorkflowEdge as DraftEdge,
  type WorkflowNode as DraftNode,
  type WorkflowPatchOp,
} from "@n8n/actions"
import { workflowDraftSchema, workflowGraphSchema } from "@/lib/validation"
import { FIT_VIEW_OPTIONS } from "@/lib/workflow"
import { useIsMobile } from "@/hooks/use-mobile"
import { Button } from "@/components/ui/button"
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupText,
  InputGroupTextarea,
} from "@/components/ui/input-group"
import { Kbd } from "@/components/ui/kbd"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { Spinner } from "@/components/ui/spinner"
import {
  aiPromptOpenAtom,
  commitGraphAtom,
  defaultCredentialsAtom,
  edgesAtom,
  isGeneratingAtom,
  nodesAtom,
  previewAtom,
  selectedNodesAtom,
} from "@/store/workflow-store"

type PartialDraft = {
  mode?: "patch" | "replace"
  ops?: (Partial<WorkflowPatchOp> | undefined)[] | null
  nodes?: (Partial<DraftNode> | undefined)[] | null
  edges?: (Partial<DraftEdge> | undefined)[] | null
}

// Streamed drafts arrive incomplete; keep only the parts that can be applied.
function applicablePart(draft: PartialDraft): WorkflowDraftPayload | null {
  if (draft.mode === "patch") {
    const ops = (draft.ops ?? []).filter(isCompletePatchOp)
    return ops.length ? { mode: "patch", ops } : null
  }
  if (draft.mode === "replace") {
    const nodes = (draft.nodes ?? []).filter((node): node is DraftNode =>
      Boolean(node?.id && node.data)
    )
    const edges = (draft.edges ?? []).filter((edge): edge is DraftEdge =>
      Boolean(edge?.source && edge.target)
    )
    return nodes.length ? { mode: "replace", nodes, edges } : null
  }
  return null
}

function readError(error: Error) {
  try {
    const body = JSON.parse(error.message) as { error?: string }
    if (body.error) return body.error
  } catch {}
  return error.message || "The draft could not be generated"
}

// Toolbar button that opens a prompt; edits apply surgically in place while new
// drafts stream onto the canvas.
export function AiDraft() {
  const isMobile = useIsMobile()
  const [open, setOpen] = useAtom(aiPromptOpenAtom)
  const isGenerating = useAtomValue(isGeneratingAtom)
  const nodes = useAtomValue(nodesAtom)
  const edges = useAtomValue(edgesAtom)
  const selectedNodes = useAtomValue(selectedNodesAtom)
  const defaultCredentials = useAtomValue(defaultCredentialsAtom)
  const setPreview = useSetAtom(previewAtom)
  const commit = useSetAtom(commitGraphAtom)
  const { fitView } = useReactFlow()
  const [prompt, setPrompt] = useState("")
  const drawnCount = useRef(0)
  const previousObjectRef = useRef<unknown>(undefined)
  const generating = useRef(false)

  const finish = () => {
    generating.current = false
    setPreview(null)
  }

  const { object, submit, stop } = useObject({
    api: "/api/workflows/draft",
    schema: workflowDraftSchema,
    onFinish: ({ object: result, error }) => {
      if (!generating.current) return
      const fail = (message: string, description?: string) => {
        toast.error(message, { description })
        finish()
      }
      if (!result) {
        return fail("The AI response was not a valid change.", error?.message)
      }

      const draft = result as WorkflowDraftPayload
      const applied = applyWorkflowPatch(nodes, edges, draft, {
        defaultCredentials,
      })
      if (applied.appliedOps === 0) {
        return fail(
          draft.mode === "patch"
            ? "No matching steps were changed. Try being more specific."
            : "The AI did not generate any workflow steps."
        )
      }
      const graph = { nodes: applied.nodes, edges: applied.edges }
      const validated = workflowGraphSchema.safeParse(graph)
      if (!validated.success) {
        return fail(
          "The resulting workflow was not valid. Try rephrasing.",
          validated.error.issues[0]?.message
        )
      }

      generating.current = false
      commit(graph)
      setPrompt("")
      toast.success(
        draft.mode === "patch" ? "Workflow updated" : "Draft ready",
        {
          description:
            draft.summary?.trim().slice(0, 240) ||
            (draft.mode === "patch"
              ? "Applied your requested change."
              : "Review each step before running it."),
        }
      )
      if (applied.structureChanged) {
        requestAnimationFrame(() =>
          fitView({ ...FIT_VIEW_OPTIONS, duration: 300 })
        )
      }
    },
    onError: (error) => {
      if (!generating.current) return
      toast.error(readError(error))
      finish()
    },
  })

  useEffect(
    () => () => {
      if (!generating.current) return
      generating.current = false
      stop()
      setPreview(null)
    },
    [setPreview, stop]
  )

  // Preview the change on the canvas while it streams in.
  useEffect(() => {
    if (!isGenerating || !object || object === previousObjectRef.current) return
    const draft = applicablePart(object as PartialDraft)
    if (!draft) return
    const preview = applyWorkflowPatch(nodes, edges, draft, {
      defaultCredentials,
    })
    setPreview({ nodes: preview.nodes, edges: preview.edges })
    if (
      preview.structureChanged &&
      preview.nodes.length !== drawnCount.current
    ) {
      drawnCount.current = preview.nodes.length
      fitView({ ...FIT_VIEW_OPTIONS, duration: 200 })
    }
  }, [
    defaultCredentials,
    edges,
    fitView,
    isGenerating,
    nodes,
    object,
    setPreview,
  ])

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault()
        setOpen(true)
      }
    }
    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [setOpen])

  const generate = () => {
    const text = prompt.trim()
    if (text.length < 5 || isGenerating) return
    let timezone: string | undefined
    try {
      timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || undefined
    } catch {}
    previousObjectRef.current = object
    generating.current = true
    drawnCount.current = nodes.length
    setPreview({ nodes, edges })
    setOpen(false)
    submit({
      prompt: text,
      timezone,
      selectedNodeIds: selectedNodes.map((n) => n.id),
      existingWorkflow: nodes.length
        ? {
            nodes: nodes.map(({ id, data }) => ({ id, data })),
            edges: edges.map(({ id, source, target, sourceHandle }) => ({
              id,
              source,
              target,
              ...(sourceHandle ? { sourceHandle } : {}),
            })),
          }
        : undefined,
    })
  }

  const cancel = () => {
    stop()
    finish()
  }

  const hasSteps = nodes.length > 0
  if (isGenerating) {
    return (
      <Button
        variant="ghost"
        size="lg"
        onClick={cancel}
        aria-label={hasSteps ? "Stop updating" : "Stop drafting"}
      >
        <Spinner data-icon="inline-start" />
        {hasSteps ? "Updating…" : "Drafting…"}
        <Square className="size-3 fill-current" />
      </Button>
    )
  }

  const selectedLabel =
    selectedNodes.length === 1
      ? getNodeDisplayName(selectedNodes[0]!.data)
      : selectedNodes.length > 1
        ? `${selectedNodes.length} steps`
        : null
  const title = hasSteps ? "Edit workflow" : "Draft a workflow"
  const trigger = (
    <Button size="lg" variant="secondary" className="max-sm:px-2.5">
      <Sparkles data-icon="inline-start" />
      <span className="max-sm:sr-only">Ask AI</span>
    </Button>
  )
  const form = (
    <DraftForm
      prompt={prompt}
      onPromptChange={setPrompt}
      onDraft={generate}
      hasSteps={hasSteps}
      selectedLabel={selectedLabel}
      autoFocus={!isMobile}
    />
  )

  if (isMobile) {
    return (
      <Drawer
        open={open}
        onOpenChange={setOpen}
        swipeDirection="down"
        showSwipeHandle
      >
        <DrawerTrigger render={trigger} />
        <DrawerContent className="rounded-t-3xl rounded-b-none border-x-0 border-b-0 [--drawer-inset:0px]">
          <DrawerHeader>
            <DrawerTitle>{title}</DrawerTitle>
          </DrawerHeader>
          <div className="min-h-0 overflow-y-auto px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
            {form}
          </div>
        </DrawerContent>
      </Drawer>
    )
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger render={trigger} />
      <PopoverContent
        side="top"
        sideOffset={12}
        className="w-[min(30rem,calc(100vw-2rem))]"
      >
        <div className="mb-2 flex items-center justify-between gap-2">
          <p className="text-sm font-medium">{title}</p>
          {selectedLabel && (
            <span className="truncate text-xs text-muted-foreground">
              Selected: {selectedLabel}
            </span>
          )}
        </div>
        {form}
      </PopoverContent>
    </Popover>
  )
}

function DraftForm({
  prompt,
  onPromptChange,
  onDraft,
  hasSteps,
  selectedLabel,
  autoFocus,
}: {
  prompt: string
  onPromptChange: (value: string) => void
  onDraft: () => void
  hasSteps: boolean
  selectedLabel: string | null
  autoFocus: boolean
}) {
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        onDraft()
      }}
    >
      <InputGroup>
        <InputGroupTextarea
          autoFocus={autoFocus}
          rows={3}
          value={prompt}
          maxLength={2000}
          aria-label="Describe the workflow"
          placeholder={
            hasSteps
              ? selectedLabel
                ? `Update ${selectedLabel}, insert a step, or tweak a branch…`
                : "Change the email subject, add a delay before sending, remove a step…"
              : "Every morning at 9, fetch today's orders and email a summary…"
          }
          onChange={(event) => onPromptChange(event.target.value)}
          onKeyDown={(event) => {
            if (
              autoFocus &&
              event.key === "Enter" &&
              !event.shiftKey &&
              !event.nativeEvent.isComposing
            ) {
              event.preventDefault()
              onDraft()
            }
          }}
          className="max-h-48 min-h-20"
        />
        <InputGroupAddon align="block-end">
          {autoFocus && (
            <InputGroupText className="text-xs">
              <Kbd>Enter</Kbd> to {hasSteps ? "apply" : "draft"}
            </InputGroupText>
          )}
          <InputGroupButton
            type="submit"
            variant="default"
            size="icon-xs"
            className="ml-auto"
            aria-label={hasSteps ? "Apply AI edit" : "Draft workflow"}
            disabled={prompt.trim().length < 5}
          >
            <ArrowUp />
          </InputGroupButton>
        </InputGroupAddon>
      </InputGroup>
    </form>
  )
}
