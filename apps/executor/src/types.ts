import type {
  WorkflowEdge,
  WorkflowNode,
} from "@n8n/actions/types";

export type { WorkflowEdge as ExecutorEdge, WorkflowNode as ExecutorNode };

export type NodeRunStatus = "SUCCESS" | "ERROR" | "CANCELLED";

export type NodeRunResult = {
  nodeId: string;
  status: NodeRunStatus;
  simulated: boolean;
  input?: unknown;
  output?: unknown;
  error?: string | null;
  durationMs: number;
  startedAt: Date;
  completedAt: Date;
};

export type TriggerPayload = Record<string, unknown> | undefined;