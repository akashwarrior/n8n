import { atom } from "jotai";
import type { NodeExecutions, WorkflowExecutions } from "@n8n/db";

export interface ExecutionWithNodes extends WorkflowExecutions {
  nodeExecutions: NodeExecutions[];
}

export const executionsAtom = atom<ExecutionWithNodes[]>([]);
export const selectedExecutionAtom = atom<ExecutionWithNodes | null>(null);
export const selectedNodeAtom = atom<NodeExecutions | null>(null);
export const autoRefreshAtom = atom(true);
export const sidebarOpenAtom = atom(true);
export const logsPanelOpenAtom = atom(false);
export const activeTabAtom = atom<"input" | "output">("output");

export const selectNodeByIdAtom = atom(null, (get, set, nodeId: string) => {
  const execution = get(selectedExecutionAtom);
  const node = execution?.nodeExecutions.find((n) => n.nodeId === nodeId);
  if (node) set(selectedNodeAtom, node);
});