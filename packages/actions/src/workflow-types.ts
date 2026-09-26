import type { ProviderType } from "./constants";

export type WorkflowNodeData = {
  label?: string;
  description?: string;
  provider?: ProviderType;
  config?: Record<string, unknown>;
  status?: "IDLE" | "PENDING" | "RUNNING" | "SUCCESS" | "ERROR" | "CANCELLED";
  enabled?: boolean;
};

export type WorkflowNode = {
  id: string;
  type?: string;
  position?: { x: number; y: number };
  data?: WorkflowNodeData;
};

export type WorkflowEdge = {
  id: string;
  source: string;
  target: string;
};
