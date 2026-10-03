"use client";

import { useReactFlow } from "@xyflow/react";
import { useAtomValue, useSetAtom } from "jotai";
import { nanoid } from "nanoid";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ActionIcon } from "../ui/action-icon";
import { ButtonGroup } from "@/components/ui/button-group";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { DeleteNodeConfirm } from "./delete-node-confirm";
import { ChevronDown, Loader2, Play, Plus, Redo2, Settings2, Trash2, Undo2 } from "lucide-react";
import {
  addNodeAtom,
  autosaveAtom,
  canRedoAtom,
  canUndoAtom,
  deleteNodeAtom,
  hasUnsavedChangesAtom,
  isGeneratingAtom,
  nodesAtom,
  projectIdAtom,
  redoAtom,
  selectedNodeIdAtom,
  showWorkflowPanelAtom,
  undoAtom,
  workflowIdAtom,
} from "@/store/workflow-store";
import type { WorkflowNode } from "@/lib/workflow-types";
import { api } from "@/lib/api-client";
import { PROVIDERS } from "@n8n/actions";

export function WorkflowToolbar() {
  const workflowId = useAtomValue(workflowIdAtom);
  const projectId = useAtomValue(projectIdAtom);
  const autosave = useSetAtom(autosaveAtom);
  const hasUnsavedChanges = useAtomValue(hasUnsavedChangesAtom);
  const nodes = useAtomValue(nodesAtom);
  const setNodes = useSetAtom(nodesAtom);
  const setShowWorkflowPanel = useSetAtom(showWorkflowPanelAtom);
  const [showDeleteAlert, setShowDeleteAlert] = useState(false);
  const [isExecuting, setIsExecuting] = useState(false);
  const [selectedTriggerId, setSelectedTriggerId] = useState<string | null>(null);
  const selectedNodeId = useAtomValue(selectedNodeIdAtom);
  const isGenerating = useAtomValue(isGeneratingAtom);
  const canUndo = useAtomValue(canUndoAtom);
  const canRedo = useAtomValue(canRedoAtom);
  const undo = useSetAtom(undoAtom);
  const redo = useSetAtom(redoAtom);
  const addNode = useSetAtom(addNodeAtom);
  const deleteNode = useSetAtom(deleteNodeAtom);
  const { screenToFlowPosition } = useReactFlow();

  const { selectedNode, triggerNodes } = useMemo(() => {
    let selectedNode = null;
    const triggerNodes: WorkflowNode[] = [];
    for (const node of nodes) {
      if (node.id === selectedNodeId) selectedNode = node;
      if (node.data.provider === "triggers") triggerNodes.push(node);
    }
    return { selectedNode, triggerNodes };
  }, [nodes, selectedNodeId]);

  // Auto-select first trigger if none selected
  const activeTrigger = selectedTriggerId
    ? triggerNodes.find((t) => t.id === selectedTriggerId)
    : triggerNodes[0];

  const handleSelectTrigger = (triggerId: string) => {
    setSelectedTriggerId(triggerId);
    setNodes(nodes.map((n) => ({ ...n, selected: n.id === triggerId })));
  };

  const validateWorkflow = (): Set<string> => {
    const errorNodes = new Set<string>();
    for (const node of nodes) {
      const { provider, config } = node.data;

      if (!provider || !config?.actionId) {
        errorNodes.add(node.id);
        continue;
      }

      const providerDef = PROVIDERS.find((p) => p.type === provider);
      if (!providerDef) continue;

      if (providerDef.requiresCredential && !config?.credentialId) {
        errorNodes.add(node.id);
        continue;
      }

      const actionDef = providerDef.actions.find((a) => a.id === config.actionId);
      if (!actionDef) continue;

      for (const field of actionDef.config) {
        if (field.required && !config?.[field.name]) {
          errorNodes.add(node.id);
          break;
        }
      }
    }
    return errorNodes;
  };

  const executeWorkflow = async () => {
    if (isExecuting || !activeTrigger) return;

    const errorNodes = validateWorkflow();
    const updatedNodes = nodes.map((n) => ({
      ...n,
      data: { ...n.data, status: errorNodes.has(n.id) ? "ERROR" as const : undefined },
    }));
    setNodes(updatedNodes);

    if (errorNodes.size > 0) {
      toast.error("Cannot execute workflow", {
        description: `${errorNodes.size} node(s) have missing configuration`,
      });
      return;
    }

    if (hasUnsavedChanges) await autosave({ immediate: true });
    setIsExecuting(true);
    toast.promise(api.execution.execute({ workflowId, projectId, triggerNodeId: activeTrigger.id }), {
      loading: "Executing workflow...",
      success: "Workflow executed successfully",
      error: "Failed to execute workflow",
      finally: () => setIsExecuting(false),
    });
  };

  const handleAddStep = () => {
    const flowWrapper = document.querySelector(".react-flow");
    if (!flowWrapper) return;
    const rect = flowWrapper.getBoundingClientRect();
    const position = screenToFlowPosition({ x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 });
    position.x -= 96;
    position.y -= 96;
    let attempts = 20;
    while (attempts-- && nodes.some((n) => Math.abs(n.position.x - position.x) < 20 && Math.abs(n.position.y - position.y) < 20)) {
      position.x += 20;
      position.y += 20;
    }
    const newNode: WorkflowNode = {
      id: nanoid(),
      type: "action",
      position,
      data: nodes.length ? {} : { provider: "triggers", config: { actionId: "Manual" } },
    };
    addNode(newNode);
    setShowWorkflowPanel(true);
  };

  const isDisabled = isExecuting || isGenerating;

  return (
    <div className="absolute top-4 right-4 z-10 flex flex-col gap-2 items-end">
      <Button disabled={isGenerating} onClick={handleAddStep} size="icon" title="Add Step" variant="secondary">
        <Plus />
      </Button>

      <ButtonGroup orientation="vertical">
        <Button disabled={!canUndo || isGenerating} onClick={undo} size="icon" title="Undo" variant="secondary">
          <Undo2 />
        </Button>
        <Button disabled={!canRedo || isGenerating} onClick={redo} size="icon" title="Redo" variant="secondary">
          <Redo2 />
        </Button>
      </ButtonGroup>

      {triggerNodes.length === 0 ? (
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <div><Button disabled size="icon" variant="secondary"><Play /></Button></div>
            </TooltipTrigger>
            <TooltipContent side="left">Add a trigger to run workflow</TooltipContent>
          </Tooltip>
        </TooltipProvider>
      ) : triggerNodes.length === 1 ? (
        <Button disabled={isDisabled} onClick={executeWorkflow} size="icon" title="Run Workflow" variant="secondary">
          {isExecuting ? <Loader2 className="animate-spin" /> : <Play />}
        </Button>
      ) : (
        <DropdownMenu>
          <div className="inline-flex -space-x-px rounded-md shadow-xs">
            <DropdownMenuTrigger asChild>
              <Button className="rounded-r-none border-l border-input px-2" disabled={isDisabled} size="icon" variant="secondary">
                <ChevronDown className="size-4" />
              </Button>
            </DropdownMenuTrigger>
            <Button className="rounded-l-none" disabled={isDisabled} onClick={executeWorkflow} size="icon" title={`Run from: ${activeTrigger?.data.label || activeTrigger?.data.config?.actionId || "Trigger"}`} variant="secondary">
              {isExecuting ? <Loader2 className="animate-spin" /> : <Play />}
            </Button>
          </div>
          <DropdownMenuContent align="end" side="left">
            {triggerNodes.map((t) => (
              <DropdownMenuItem
                key={t.id}
                onClick={() => handleSelectTrigger(t.id)}
                className={t.id === activeTrigger?.id ? "bg-accent" : ""}
              >
                <ActionIcon type={t.data.provider} className="size-4" />
                {t.data.label || (t.data.config?.actionId as string) || "Trigger"}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      )}

      {selectedNode && (
        <ButtonGroup orientation="vertical">
          <Button onClick={() => setShowWorkflowPanel(true)} size="icon" title="Properties" variant="secondary">
            <Settings2 />
          </Button>
          <Button onClick={() => setShowDeleteAlert(true)} size="icon" title="Delete" variant="secondary">
            <Trash2 />
          </Button>
        </ButtonGroup>
      )}

      <DeleteNodeConfirm
        open={showDeleteAlert}
        onOpenChange={setShowDeleteAlert}
        onConfirm={() => {
          if (selectedNodeId) deleteNode(selectedNodeId);
          setShowDeleteAlert(false);
        }}
      />
    </div>
  );
}
