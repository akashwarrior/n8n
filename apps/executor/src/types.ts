type NodeRunStatus = "SUCCESS" | "ERROR" | "SKIPPED"

export type NodeRunResult = {
  nodeId: string
  status: NodeRunStatus
  input?: unknown
  output?: unknown
  error?: string | null
  durationMs: number
  startedAt: Date
  completedAt: Date
}

export type TriggerPayload = Record<string, unknown> | undefined
