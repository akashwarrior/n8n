import type { ExecutionStatus, NodeExecutions } from "@n8n/db";
import { PROVIDERS } from "@n8n/actions";

const STATUS_MAP: Record<
  string,
  { label: string; color: string; textClass: string; badgeClass: string }
> = {
  IDLE: {
    label: "Idle",
    color: "muted",
    textClass: "text-muted-foreground",
    badgeClass: "bg-muted-foreground hover:bg-muted-foreground/90 text-white",
  },
  PENDING: {
    label: "Pending",
    color: "amber",
    textClass: "text-amber-500",
    badgeClass: "bg-amber-500 hover:bg-amber-500/90 text-white",
  },
  RUNNING: {
    label: "Running",
    color: "blue",
    textClass: "text-blue-500",
    badgeClass: "bg-blue-500 hover:bg-blue-500/90 text-white",
  },
  SUCCESS: {
    label: "Succeeded",
    color: "emerald",
    textClass: "text-emerald-500",
    badgeClass: "bg-emerald-500 hover:bg-emerald-500/90 text-white",
  },
  ERROR: {
    label: "Error",
    color: "destructive",
    textClass: "text-destructive",
    badgeClass: "bg-destructive hover:bg-destructive/90 text-white",
  },
  CANCELLED: {
    label: "Cancelled",
    color: "muted",
    textClass: "text-muted-foreground",
    badgeClass: "bg-muted-foreground hover:bg-muted-foreground/90 text-white",
  },
};

export function getStatusConfig(status: ExecutionStatus | string) {
  const config = STATUS_MAP[status as string] || STATUS_MAP.PENDING;
  return {
    label: config.label,
    textClass: config.textClass,
    badgeClass: config.badgeClass,
  };
}

export const isActiveStatus = (status: ExecutionStatus | string) =>
  status === "PENDING" || status === "RUNNING";

export function formatDuration(ms: number | null | undefined): string {
  const duration = ms ?? 0;
  if (duration < 1000) return `${duration}ms`;
  if (duration < 60000) return `${(duration / 1000).toFixed(1)}s`;
  return `${(duration / 60000).toFixed(1)}m`;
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

export const STATUS_COLORS = {
  SUCCESS: "#10b981",
  ERROR: "#ef4444",
  PENDING: "#f59e0b",
  RUNNING: "#3b82f6",
  CANCELLED: "#6b7280",
} as const;