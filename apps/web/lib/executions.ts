import type { ExecutionStatus, NodeExecution } from "@n8n/db"
import type { AnalyticsData } from "./api-client"
import { findAction, findProvider } from "@n8n/actions"

export function summarize(days: AnalyticsData["dailyData"]) {
  let total = 0
  let failed = 0
  let success = 0
  for (const day of days) {
    total += day.success + day.error + day.other
    failed += day.error
    success += day.success
  }
  return {
    total,
    failed,
    rate: total ? `${Number(((success * 100) / total).toFixed(1))}%` : "—",
  }
}

export function parseExecutionId(raw: unknown): number | null {
  if (typeof raw !== "string" || !/^[1-9]\d*$/.test(raw)) return null
  const id = Number(raw)
  return id <= 2_147_483_647 ? id : null
}

type StatusMeta = { label: string; dot: string; text: string }

const STATUS: Record<ExecutionStatus, StatusMeta> = {
  PENDING: { label: "Queued", dot: "bg-warning", text: "text-warning" },
  RUNNING: { label: "Running", dot: "bg-info", text: "text-info" },
  SUCCESS: { label: "Succeeded", dot: "bg-success", text: "text-success" },
  ERROR: { label: "Failed", dot: "bg-destructive", text: "text-destructive" },
  SKIPPED: {
    label: "Skipped",
    dot: "bg-muted-foreground/40",
    text: "text-muted-foreground",
  },
}

export const EXECUTION_STATUSES = Object.keys(STATUS) as ExecutionStatus[]

export function getStatusMeta(status: ExecutionStatus | string): StatusMeta {
  return STATUS[status as ExecutionStatus] ?? STATUS.PENDING
}

export const isActiveStatus = (status: ExecutionStatus | string) =>
  status === "PENDING" || status === "RUNNING"

export function getStepDisplayInfo(
  step: Pick<NodeExecution, "label" | "provider" | "actionId">
) {
  const provider = findProvider(step.provider)
  const action = findAction(step.provider, step.actionId ?? undefined)

  return {
    name: step.label || action?.label || step.actionId || "Unnamed step",
    providerLabel: provider?.label || step.provider || "Unknown",
    actionLabel: action?.label || step.actionId || "Unknown action",
  }
}
