import type {
  ActionConfigField,
  ActionInput,
  NodeOutputHandle,
  SwitchCase,
  SwitchOperator,
} from "../types"
import { ActionError, isRecord } from "../utils"
import { evaluateRule } from "./condition"

export const SWITCH_OPERATORS: readonly {
  value: SwitchOperator
  label: string
}[] = [
  { value: "equals", label: "equals" },
  { value: "not_equals", label: "does not equal" },
  { value: "contains", label: "contains" },
  { value: "starts_with", label: "starts with" },
  { value: "ends_with", label: "ends with" },
  { value: "regex", label: "matches regex" },
]

const DEFAULT_SWITCH_CASES: SwitchCase[] = [
  { id: "case-1", label: "Case 1", operator: "equals", value: "" },
  { id: "case-2", label: "Case 2", operator: "equals", value: "" },
]

export function normalizeSwitchCases(raw: unknown): SwitchCase[] {
  if (!Array.isArray(raw)) return []
  return raw.filter(isRecord).map((item, index) => ({
    id:
      typeof item.id === "string" && item.id.trim()
        ? item.id.trim()
        : `case-${index + 1}`,
    label: typeof item.label === "string" ? item.label : `Case ${index + 1}`,
    operator: (typeof item.operator === "string"
      ? item.operator
      : "equals") as SwitchOperator,
    value: item.value == null ? "" : String(item.value),
  }))
}

export function getSwitchOutputHandles(
  config?: Record<string, unknown>
): NodeOutputHandle[] {
  const cases = normalizeSwitchCases(config?.cases)
  const resolved = cases.length > 0 ? cases : DEFAULT_SWITCH_CASES
  return [
    ...resolved.map((c, index) => ({
      id: c.id,
      label: c.label.trim() || `Case ${index + 1}`,
      tone: "info" as const,
    })),
    { id: "default", label: "Default", tone: "default" as const },
  ]
}

export async function runSwitch(
  input: ActionInput
): Promise<{ value: unknown; matchedCase: string | null; branch: string }> {
  const cases = normalizeSwitchCases(input.cases)
  if (cases.length === 0) {
    throw new ActionError("Switch needs at least one case")
  }

  for (const item of cases) {
    if (evaluateRule(input.value, item.operator, item.value)) {
      return {
        value: input.value,
        matchedCase: item.id,
        branch: item.id,
      }
    }
  }

  return {
    value: input.value,
    matchedCase: null,
    branch: "default",
  }
}

export const switchConfig: ActionConfigField[] = [
  {
    name: "value",
    label: "Value to match",
    type: "text",
    required: true,
    placeholder: "{{Webhook.body.type}} or {{HTTP.status}}",
    description: "Compared against each case in order. First match wins.",
  },
  {
    name: "cases",
    label: "Cases",
    type: "cases",
    required: true,
    default: DEFAULT_SWITCH_CASES,
    description:
      "Each case creates an output handle. Unmatched values route to Default.",
  },
]
