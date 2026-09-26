import type { ProviderType } from "./constants";

export type { ProviderType } from "./constants";
export type {
  WorkflowEdge,
  WorkflowNode,
  WorkflowNodeData,
} from "./workflow-types";

export type ActionConfigField = {
  name: string;
  label: string;
  type:
    | "text"
    | "textarea"
    | "select"
    | "code"
    | "json"
    | "number"
    | "checkbox"
    | "timezone"
    | "display";
  required?: boolean;
  placeholder?: string;
  description?: string;
  options?: { label: string; value: string }[];
  default?: unknown;
};

export type ExecutionContext = {
  credentials: Record<string, string>;
  simulate: boolean;
  projectId?: string;
};

export type ActionFunction = (
  input: any,
  context?: ExecutionContext,
) => Promise<unknown>;

export type ActionDefinition = {
  id: string;
  label: string;
  description: string;
  config: ActionConfigField[];
  run: ActionFunction;
  simulate?: ActionFunction;
};

export type RegistryAction = {
  run: ActionFunction;
  simulate?: ActionFunction;
  requiresCredential: boolean;
};

export type Provider = {
  type: ProviderType;
  label: string;
  description: string;
  requiresCredential: boolean;

  formFields: Array<{
    id: string;
    label: string;
    type: string;
    placeholder?: string;
    helpText?: string;
    helpLink?: { text: string; url: string };
    configKey: string;
  }>;

  actions: ActionDefinition[];
};
