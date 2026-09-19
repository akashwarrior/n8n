import { atom } from "jotai";
import { formatDistanceStrict } from "date-fns";
import { PROVIDERS } from "@n8n/actions";
import type {
  ExecutionStatus,
  NodeExecutions,
  WorkflowExecutions,
} from "@n8n/db";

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

export const selectNodeAtom = atom(null, (get, set, node: NodeExecutions) => {
  set(selectedNodeAtom, node);
});

export const selectNodeByIdAtom = atom(null, (get, set, nodeId: string) => {
  const execution = get(selectedExecutionAtom);
  const node = execution?.nodeExecutions.find((n) => n.nodeId === nodeId);
  if (node) set(selectedNodeAtom, node);
});

const STATUS_MAP = {
  PENDING: { label: "Pending", color: "amber" },
  RUNNING: { label: "Running", color: "blue" },
  SUCCESS: { label: "Succeeded", color: "emerald" },
  ERROR: { label: "Error", color: "destructive" },
  CANCELLED: { label: "Cancelled", color: "muted" },
} as const;

export function getStatusConfig(status: ExecutionStatus | string) {
  const config = STATUS_MAP[status as ExecutionStatus] || STATUS_MAP.PENDING;
  const isDestructive = config.color === "destructive";
  const isMuted = config.color === "muted";

  return {
    label: config.label,
    textClass: isDestructive
      ? "text-destructive"
      : isMuted
        ? "text-muted-foreground"
        : `text-${config.color}-500`,
    badgeClass: isDestructive
      ? "bg-destructive hover:bg-destructive/90 text-white"
      : isMuted
        ? "bg-muted-foreground hover:bg-muted-foreground/90 text-white"
        : `bg-${config.color}-500 hover:bg-${config.color}-500/90 text-white`,
  };
}

export const isActiveStatus = (status: ExecutionStatus | string) =>
  status === "PENDING" || status === "RUNNING";

export function formatDuration(ms: number | null | undefined): string {
  const duration = ms ?? 0;
  return duration < 1000 ? `${duration}ms` : formatDistanceStrict(0, duration);
}

export function getNodeDisplayInfo(node: NodeExecutions) {
  const provider = PROVIDERS.find((p) => p.type === node.nodeType);
  const action = provider?.actions.find((a) => a.id === node.actionId);

  return {
    name: node.nodeName || action?.label || node.actionId || "Unnamed Node",
    providerLabel: provider?.label || node.nodeType || "Unknown",
    actionLabel: action?.label || node.actionId || "Unknown Action",
  };
}
