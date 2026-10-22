"use client"

import { useEffect } from "react"
import { Provider, useAtomValue, useSetAtom } from "jotai"
import { useHydrateAtoms } from "jotai/utils"
import { ReactFlowProvider } from "@xyflow/react"
import useSWR from "swr"
import {
  credentialsKey,
  fetchAllPages,
  type CredentialItem,
} from "@/lib/api-client"
import type { WorkflowEdge, WorkflowNode } from "@/lib/workflow"
import { Canvas } from "@/components/editor/canvas"
import {
  EditorHeader,
  type EditorWorkflow,
} from "@/components/editor/editor-header"
import { Inspector } from "@/components/editor/inspector"
import { RunsView } from "@/components/runs/runs-view"
import {
  activeRunIdAtom,
  aiEnabledAtom,
  autosaveAtom,
  flushAutosaveAtom,
  credentialsAtom,
  edgesAtom,
  hasUnsavedChangesAtom,
  nodesAtom,
  projectIdAtom,
  tabAtom,
  workflowIdAtom,
  type EditorTab,
} from "@/store/workflow-store"

type WorkflowEditorProps = {
  workflow: EditorWorkflow
  initialNodes: WorkflowNode[]
  initialEdges: WorkflowEdge[]
  initialTab: EditorTab
  initialRunId?: number
  aiEnabled: boolean
}

export function WorkflowEditor(props: WorkflowEditorProps) {
  return (
    <Provider key={props.workflow.id}>
      <EditorShell {...props} />
    </Provider>
  )
}

function EditorShell({
  workflow,
  initialNodes,
  initialEdges,
  initialTab,
  initialRunId,
  aiEnabled,
}: WorkflowEditorProps) {
  useHydrateAtoms([
    [nodesAtom, initialNodes],
    [edgesAtom, initialEdges],
    [projectIdAtom, workflow.project.id],
    [workflowIdAtom, workflow.id],
    [tabAtom, initialTab],
    [activeRunIdAtom, initialRunId ?? null],
    [aiEnabledAtom, aiEnabled],
  ] as const)

  const tab = useAtomValue(tabAtom)
  const hasUnsavedChanges = useAtomValue(hasUnsavedChangesAtom)
  const setCredentials = useSetAtom(credentialsAtom)
  const autosave = useSetAtom(autosaveAtom)
  const flushAutosave = useSetAtom(flushAutosaveAtom)
  const { data: credentials } = useSWR<CredentialItem[]>(
    credentialsKey(workflow.project.id),
    fetchAllPages
  )

  useEffect(() => {
    if (credentials) setCredentials(credentials)
  }, [credentials, setCredentials])

  useEffect(
    () => () => {
      void flushAutosave()
    },
    [flushAutosave]
  )

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "s") {
        event.preventDefault()
        void autosave({ immediate: true })
      }
    }
    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [autosave])

  useEffect(() => {
    if (!hasUnsavedChanges) return
    const warn = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener("beforeunload", warn)
    return () => window.removeEventListener("beforeunload", warn)
  }, [hasUnsavedChanges])

  return (
    <div className="flex h-svh min-h-0 flex-col bg-surface">
      <EditorHeader workflow={workflow} />
      <div className="relative flex min-h-0 flex-1">
        {tab === "editor" ? (
          <ReactFlowProvider>
            <Canvas />
            <Inspector />
          </ReactFlowProvider>
        ) : (
          <RunsView workflowId={workflow.id} />
        )}
      </div>
    </div>
  )
}
