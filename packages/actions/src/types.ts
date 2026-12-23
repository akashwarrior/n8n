export const PROVIDER_IDS = {
  TRIGGER: "trigger",
  SYSTEM: "system",
  AI: "ai",
  RESEND: "resend",
  HTTP: "http",
  WEBHOOK: "webhook",
} as const

export type ProviderId = (typeof PROVIDER_IDS)[keyof typeof PROVIDER_IDS]

export const ACTION_IDS = {
  MANUAL: "manual",
  SCHEDULE: "schedule",
  WEBHOOK: "webhook",
  HTTP_REQUEST: "http-request",
  CONDITION: "condition",
  SWITCH: "switch",
  TRANSFORM: "transform",
  LOOP: "loop",
  DELAY: "delay",
  RESPOND_WEBHOOK: "respond-webhook",
  AI_GENERATE: "generate",
  SEND_EMAIL: "send-email",
} as const

export type ActionId = (typeof ACTION_IDS)[keyof typeof ACTION_IDS]

export type ExecutionStatus =
  "PENDING" | "RUNNING" | "SUCCESS" | "ERROR" | "SKIPPED"

export type FieldCondition = {
  field: string
  values: string[]
}

type ActionFieldType =
  | "text"
  | "textarea"
  | "select"
  | "json"
  | "number"
  | "boolean"
  | "timezone"
  | "weekdays"
  | "rules"
  | "cases"
  | "fields"
  | "display"

export type ActionConfigField = {
  name: string
  label: string
  type: ActionFieldType
  required?: boolean
  placeholder?: string
  description?: string
  options?: { label: string; value: string }[]
  default?: unknown
  min?: number
  max?: number
  showWhen?: FieldCondition
}

type CredentialField = {
  name: string
  label: string
  type?: "text" | "email" | "select"
  secret?: boolean
  required?: boolean
  default?: string
  options?: { label: string; value: string }[]
  placeholder?: string
  helpText?: string
  helpLink?: { text: string; url: string }
  showWhen?: FieldCondition
}

type ActionCredentialRequirement = {
  provider: ProviderId
  required: boolean
  label?: string
  description?: string
}

export type NodeOutputHandle = {
  id: string
  label: string
  tone?: "default" | "success" | "destructive" | "info"
}

export type ConditionOperator =
  | "equals"
  | "not_equals"
  | "greater_than"
  | "greater_or_equal"
  | "less_than"
  | "less_or_equal"
  | "contains"
  | "not_contains"
  | "starts_with"
  | "ends_with"
  | "is_empty"
  | "is_not_empty"
  | "is_true"
  | "is_false"
  | "regex"

export type ConditionRule = {
  left: string
  operator: ConditionOperator
  right?: string
}

export type SwitchOperator =
  "equals" | "not_equals" | "contains" | "starts_with" | "ends_with" | "regex"

export type SwitchCase = {
  id: string
  label: string
  operator: SwitchOperator
  value: string
}

export type TransformFieldType =
  "auto" | "string" | "number" | "boolean" | "json"

export type TransformField = {
  key: string
  value: string
  type: TransformFieldType
}

export type ActionInput = Record<string, unknown>

export type ExecutionContext = {
  credentials: Record<string, string>
  fetch?: typeof fetch
  signal?: AbortSignal
}

type ActionFunction = (
  input: ActionInput,
  context: ExecutionContext
) => Promise<unknown>

export type ActionDefinition = {
  id: ActionId
  label: string
  description: string
  config: ActionConfigField[]
  run: ActionFunction
  credential?: ActionCredentialRequirement
  getOutputHandles?: (config?: Record<string, unknown>) => NodeOutputHandle[]
}

export type Provider = {
  id: ProviderId
  label: string
  description: string
  credentialFields: CredentialField[]
  actions: ActionDefinition[]
}

export type WorkflowNodeData = {
  label?: string
  description?: string
  provider?: ProviderId
  config?: Record<string, unknown>
  status?: ExecutionStatus
  enabled?: boolean
}

export type WorkflowNode = {
  id: string
  type?: string
  position?: { x: number; y: number }
  data?: WorkflowNodeData
}

export type WorkflowEdge = {
  id: string
  source: string
  target: string
  sourceHandle?: string | null
  targetHandle?: string | null
}
