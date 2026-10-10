import {
  aiProvider,
  httpAuthProvider,
  resendProvider,
  systemProvider,
  triggerProvider,
  webhookAuthProvider,
} from "./providers"
import { computeDelayMs } from "./actions/delay"
import { normalizeConditionRules } from "./actions/condition"
import {
  parseSelectedWeekdays,
  validateCronExpression,
} from "./actions/schedule"
import { normalizeSwitchCases } from "./actions/switch"
import { normalizeTransformFields } from "./actions/transform"
import {
  ACTION_IDS,
  PROVIDER_IDS,
  type ActionConfigField,
  type ActionDefinition,
  type NodeOutputHandle,
  type Provider,
  type ProviderId,
  type WorkflowEdge,
  type WorkflowNode,
  type WorkflowNodeData,
} from "./types"
import { isFieldVisible, isValidJson } from "./utils"

export const PROVIDERS: Provider[] = [
  triggerProvider,
  systemProvider,
  aiProvider,
  resendProvider,
  httpAuthProvider,
  webhookAuthProvider,
]

export const ACTION_PROVIDERS: Provider[] = PROVIDERS.filter(
  (provider) => provider.actions.length > 0
)

export const CREDENTIAL_PROVIDERS: Provider[] = PROVIDERS.filter(
  (provider) => provider.credentialFields.length > 0
)

const PROVIDER_MAP = new Map<string, Provider>(
  PROVIDERS.map((provider) => [provider.id, provider])
)

export function isCredentialProviderId(value: unknown): value is ProviderId {
  return CREDENTIAL_PROVIDERS.some((provider) => provider.id === value)
}

export function findProvider(id?: string): Provider | undefined {
  return id ? PROVIDER_MAP.get(id) : undefined
}

export function findAction(
  providerId?: string,
  actionId?: string
): ActionDefinition | undefined {
  if (!providerId || !actionId) return undefined
  return PROVIDER_MAP.get(providerId)?.actions.find(
    (action) => action.id === actionId
  )
}

export function getActionId(data: WorkflowNodeData | undefined) {
  const actionId = data?.config?.actionId
  return typeof actionId === "string" ? actionId : undefined
}

export function findNodeAction(data: WorkflowNodeData | undefined) {
  return findAction(data?.provider, getActionId(data))
}

export function getNodeDisplayName(data: WorkflowNodeData | undefined): string {
  return data?.label?.trim() || findNodeAction(data)?.label || ""
}

export function getNodeOutputHandles(
  data: WorkflowNodeData | undefined
): NodeOutputHandle[] | null {
  return findNodeAction(data)?.getOutputHandles?.(data?.config) ?? null
}

export function getActionDefaults(
  providerId: string | undefined,
  actionId: string
): Record<string, unknown> {
  const fields = findAction(providerId, actionId)?.config ?? []
  return Object.fromEntries(
    fields
      .filter(
        (field) => field.type !== "display" && field.default !== undefined
      )
      .map((field) => [field.name, structuredClone(field.default)])
  )
}

export function getCredentialDefaults(
  providerId: string
): Record<string, string> {
  const fields = findProvider(providerId)?.credentialFields ?? []
  return Object.fromEntries(
    fields
      .filter((field) => field.default !== undefined)
      .map((field) => [field.name, field.default!])
  )
}

export function sanitizeCredentialConfig(
  providerId: string,
  config: Record<string, string>
): Record<string, string> {
  const provider = findProvider(providerId)
  if (!provider) return {}
  const defaults = getCredentialDefaults(providerId)
  const cleaned: Record<string, string> = {}
  for (const field of provider.credentialFields) {
    if (!isFieldVisible(field.showWhen, config, defaults)) continue
    const value = config[field.name] ?? defaults[field.name]
    if (typeof value === "string" && value.trim()) {
      cleaned[field.name] = value.trim()
    }
  }
  return cleaned
}

export function validateCredentialConfig(
  providerId: string,
  config: Record<string, string>
): string | null {
  const provider = findProvider(providerId)
  if (!provider || provider.credentialFields.length === 0) {
    return "This service does not support credentials"
  }
  const defaults = getCredentialDefaults(providerId)
  for (const field of provider.credentialFields) {
    if (!isFieldVisible(field.showWhen, config, defaults)) continue
    const value = (config[field.name] ?? defaults[field.name] ?? "").trim()
    if (field.required !== false && !value) {
      return `${field.label} is required`
    }
    if (
      field.type === "select" &&
      field.options &&
      value &&
      !field.options.some((option) => option.value === value)
    ) {
      return `${field.label} has an invalid option`
    }
  }
  return null
}

const INTEGER_FIELDS = new Set([
  "hours",
  "minutes",
  "seconds",
  "intervalValue",
  "statusCode",
  "retries",
  "timeoutMs",
  "maxIterations",
  "maxTokens",
])

function isValidTimezone(tz: string): boolean {
  try {
    Intl.DateTimeFormat(undefined, { timeZone: tz })
    return true
  } catch {
    return false
  }
}

export function isJsonField(
  field: ActionConfigField,
  config?: Record<string, unknown>
) {
  if (field.type !== "json") return false
  if (field.name !== "body") return true
  if (config?.actionId === ACTION_IDS.HTTP_REQUEST) {
    return (
      typeof config.body !== "string" || /^\s*(?:\{(?!\{)|\[)/.test(config.body)
    )
  }
  return (
    config?.actionId === ACTION_IDS.RESPOND_WEBHOOK &&
    (config.contentType ?? "application/json") === "application/json"
  )
}

export function getNodeProblem(
  data: WorkflowNodeData | undefined,
  availableCredentials?: ReadonlyMap<string, string>
): string | null {
  const actionId = getActionId(data)
  if (!data?.provider || !actionId) return "Choose what this step does"

  const action = findAction(data.provider, actionId)
  if (!action) return "This step uses an unknown action"

  const credential = action.credential
  const credentialId =
    typeof data.config?.credentialId === "string"
      ? data.config.credentialId.trim()
      : ""

  if (credential?.required && !credentialId) {
    return `${findProvider(credential.provider)?.label ?? "Service"} credential is required`
  }

  if (
    credential &&
    credentialId &&
    availableCredentials &&
    availableCredentials.get(credentialId) !== credential.provider
  ) {
    return "Selected credential no longer exists"
  }

  const defaults = getActionDefaults(data.provider, actionId)
  for (const field of action.config) {
    if (field.type === "display") continue
    if (!isFieldVisible(field.showWhen, data.config, defaults)) continue

    const value = data.config?.[field.name] ?? defaults[field.name]

    if (field.type === "rules") {
      const rules = normalizeConditionRules(value)
      if (rules.length === 0) return "Add at least one rule"
      if (rules.some((rule) => !String(rule.left ?? "").trim())) {
        return "Every condition rule needs a left value"
      }
      continue
    }

    if (field.type === "cases") {
      const cases = normalizeSwitchCases(value)
      if (cases.length === 0) return "Add at least one switch case"
      const ids = new Set(cases.map((item) => item.id))
      if (ids.size !== cases.length || ids.has("default")) {
        return "Switch case IDs must be unique and cannot use default"
      }
      if (cases.some((item) => !item.value.trim())) {
        return "Every switch case needs a value to match"
      }
      continue
    }

    if (field.type === "fields") {
      const fields = normalizeTransformFields(value)
      if (fields.length === 0 || !fields.some((item) => item.key.trim())) {
        return "Add at least one field name"
      }
      continue
    }

    if (field.type === "weekdays") {
      if (field.required && parseSelectedWeekdays(value).length === 0) {
        return "Select at least one weekday"
      }
      continue
    }

    if (field.type === "boolean") continue

    const isEmpty =
      value == null || (typeof value === "string" && !value.trim())

    if (field.required && isEmpty) return `${field.label} is required`
    if (
      field.type === "select" &&
      !isEmpty &&
      field.options &&
      !field.options.some((option) => option.value === value)
    ) {
      return `${field.label} has an invalid option`
    }
    if (
      field.type === "timezone" &&
      typeof value === "string" &&
      value.trim()
    ) {
      if (!isValidTimezone(value.trim())) {
        return `${field.label} is not a valid timezone`
      }
    }
    if (field.type === "number" && !isEmpty) {
      const number = Number(value)
      if (
        !Number.isFinite(number) ||
        (INTEGER_FIELDS.has(field.name) && !Number.isInteger(number)) ||
        (field.min !== undefined && number < field.min) ||
        (field.max !== undefined && number > field.max)
      ) {
        return `${field.label} is out of range`
      }
    }
    if (
      isJsonField(field, data.config) &&
      typeof value === "string" &&
      value.trim()
    ) {
      if (!value.includes("{{") && !isValidJson(value)) {
        return `${field.label} is not valid JSON`
      }
    }
  }

  if (
    data.provider === PROVIDER_IDS.TRIGGER &&
    actionId === ACTION_IDS.SCHEDULE &&
    String(data.config?.mode ?? defaults.mode) === "cron"
  ) {
    const cron = String(data.config?.cron ?? defaults.cron ?? "")
    const cronError = validateCronExpression(cron)
    if (cronError) return cronError
  }

  if (data.provider === PROVIDER_IDS.SYSTEM && actionId === ACTION_IDS.DELAY) {
    try {
      computeDelayMs({
        ...defaults,
        ...data.config,
      })
    } catch (error) {
      return error instanceof Error ? error.message : "Invalid delay"
    }
  }

  return null
}

export function getWorkflowProblems(
  nodes: WorkflowNode[],
  edges: WorkflowEdge[],
  availableCredentials?: ReadonlyMap<string, string>
): { workflowError: string | null; nodeProblems: Map<string, string> } {
  const nodeProblems = new Map<string, string>()
  const triggers = nodes.filter(
    (node) => node.data?.provider === PROVIDER_IDS.TRIGGER
  )
  const trigger = triggers[0]

  if (!trigger) {
    for (const node of nodes) {
      if (!edges.some((edge) => edge.target === node.id)) {
        nodeProblems.set(node.id, "Workflow needs a trigger")
      }
    }
    return {
      workflowError:
        "Add a trigger step before activating or running this workflow",
      nodeProblems,
    }
  }
  if (triggers.length > 1) {
    return {
      workflowError: "A workflow can only have one trigger step",
      nodeProblems,
    }
  }
  if (trigger.data?.enabled === false) {
    nodeProblems.set(trigger.id, "Trigger step is disabled")
    return { workflowError: null, nodeProblems }
  }

  const reachable = new Set([trigger.id])
  for (const id of reachable) {
    for (const edge of edges) {
      if (edge.source === id) reachable.add(edge.target)
    }
  }

  const isWebhookTrigger = getActionId(trigger.data) === ACTION_IDS.WEBHOOK
  let hasRespondStep = false

  for (const node of nodes) {
    if (!reachable.has(node.id) || node.data?.enabled === false) continue
    if (getActionId(node.data) === ACTION_IDS.RESPOND_WEBHOOK) {
      hasRespondStep = true
      if (!isWebhookTrigger) {
        nodeProblems.set(
          node.id,
          "Respond to Webhook only works with a Webhook trigger"
        )
        continue
      }
    }
    const problem = getNodeProblem(node.data, availableCredentials)
    if (problem) nodeProblems.set(node.id, problem)
  }

  if (
    isWebhookTrigger &&
    trigger.data?.config?.responseMode === "respond_node" &&
    !hasRespondStep &&
    !nodeProblems.has(trigger.id)
  ) {
    nodeProblems.set(
      trigger.id,
      "Connect a Respond to Webhook step, or switch Response mode to 202"
    )
  }

  return { workflowError: null, nodeProblems }
}

export {
  NODE_HEIGHT,
  NODE_PITCH,
  NODE_WIDTH,
  applyWorkflowPatch,
  findFreePosition,
  getNodeHeight,
  isCompletePatchOp,
  layoutWorkflowNodes,
  pickSourceHandle,
  type WorkflowDraftPayload,
  type WorkflowPatchOp,
} from "./patch"

export {
  CONDITION_OPERATORS,
  UNARY_CONDITION_OPERATORS,
  normalizeConditionRules,
} from "./actions/condition"
export { httpRequestTiming } from "./actions/http-request"
export { computeDelayMs } from "./actions/delay"
export { extractLoopItems } from "./actions/loop"
export {
  filterWebhookHeaders,
  type WebhookResponsePayload,
} from "./actions/respond-webhook"
export {
  WEEKDAYS,
  isScheduleDue,
  summarizeSchedule,
  validateCronExpression,
} from "./actions/schedule"
export {
  SWITCH_OPERATORS,
  getSwitchOutputHandles,
  normalizeSwitchCases,
} from "./actions/switch"
export {
  TRANSFORM_FIELD_TYPES,
  normalizeTransformFields,
} from "./actions/transform"
export { ACTION_IDS, PROVIDER_IDS } from "./types"
export type {
  ActionConfigField,
  ActionId,
  ConditionOperator,
  ConditionRule,
  ExecutionContext,
  ExecutionStatus,
  Provider,
  ProviderId,
  SwitchCase,
  SwitchOperator,
  TransformField,
  TransformFieldType,
  WorkflowEdge,
  WorkflowNode,
  WorkflowNodeData,
} from "./types"
export {
  ActionError,
  isFieldVisible,
  isValidJson,
  isRecord,
  toText,
  parseJson,
} from "./utils"
