import type { Edge, Node } from "@xyflow/react";
import type { WorkflowNodeData } from "@n8n/actions/types";

export type WorkflowNode = Node<WorkflowNodeData>;
export type WorkflowEdge = Edge;
export type { WorkflowNodeData } from "@n8n/actions/types";