import type {
  ActionConfigField,
  ActionInput,
  ConditionOperator,
  ConditionRule,
  NodeOutputHandle,
} from "../types"
import { ActionError, isRecord, readString, toText } from "../utils"

export const CONDITION_OPERATORS: readonly {
  value: ConditionOperator
  label: string
  unary?: boolean
}[] = [
  { value: "equals", label: "equals" },
  { value: "not_equals", label: "does not equal" },
  { value: "greater_than", label: "is greater than" },
  { value: "greater_or_equal", label: "is at least" },
  { value: "less_than", label: "is less than" },
  { value: "less_or_equal", label: "is at most" },
  { value: "contains", label: "contains" },
  { value: "not_contains", label: "does not contain" },
  { value: "starts_with", label: "starts with" },
  { value: "ends_with", label: "ends with" },
  { value: "is_empty", label: "is empty", unary: true },
  { value: "is_not_empty", label: "is not empty", unary: true },
  { value: "is_true", label: "is true", unary: true },
  { value: "is_false", label: "is false", unary: true },
  { value: "regex", label: "matches regex" },
]

export const UNARY_CONDITION_OPERATORS = new Set<ConditionOperator>(
  CONDITION_OPERATORS.filter((op) => op.unary).map((op) => op.value)
)

const MAX_REGEX_LENGTH = 500

function toNumber(value: unknown): number | null {
  if (typeof value === "number") return Number.isFinite(value) ? value : null
  if (typeof value === "string") {
    const trimmed = value.trim()
    if (!trimmed) return null
    const parsed = Number(trimmed)
    return Number.isFinite(parsed) ? parsed : null
  }
  return null
}

function isValueEmpty(value: unknown): boolean {
  if (value === undefined || value === null) return true
  if (typeof value === "string") return value.trim().length === 0
  if (Array.isArray(value)) return value.length === 0
  if (isRecord(value)) return Object.keys(value).length === 0
  return false
}

function isValueTruthy(value: unknown): boolean {
  if (typeof value === "boolean") return value
  if (typeof value === "number") return value !== 0 && !Number.isNaN(value)
  if (typeof value === "string") {
    const normalized = value.trim().toLowerCase()
    if (
      !normalized ||
      normalized === "false" ||
      normalized === "0" ||
      normalized === "null" ||
      normalized === "undefined"
    ) {
      return false
    }
    return true
  }
  return !isValueEmpty(value)
}

function areEqual(left: unknown, right: unknown): boolean {
  if (left === right) return true
  if (left == null && right == null) return true

  const leftNum = toNumber(left)
  const rightNum = toNumber(right)
  if (leftNum !== null && rightNum !== null) {
    return leftNum === rightNum
  }

  if (typeof left === "boolean" || typeof right === "boolean") {
    return (
      toText(left).trim().toLowerCase() === toText(right).trim().toLowerCase()
    )
  }

  return toText(left) === toText(right)
}

export function evaluateRule(
  left: unknown,
  operator: ConditionOperator,
  right?: unknown
): boolean {
  switch (operator) {
    case "equals":
      return areEqual(left, right)
    case "not_equals":
      return !areEqual(left, right)
    case "greater_than":
    case "greater_or_equal":
    case "less_than":
    case "less_or_equal": {
      const a = toNumber(left)
      const b = toNumber(right)
      if (a === null || b === null) {
        const sa = toText(left)
        const sb = toText(right)
        if (operator === "greater_than") return sa > sb
        if (operator === "greater_or_equal") return sa >= sb
        if (operator === "less_than") return sa < sb
        return sa <= sb
      }
      if (operator === "greater_than") return a > b
      if (operator === "greater_or_equal") return a >= b
      if (operator === "less_than") return a < b
      return a <= b
    }
    case "contains": {
      if (Array.isArray(left)) {
        return left.some((item) => areEqual(item, right))
      }
      return toText(left).includes(toText(right))
    }
    case "not_contains": {
      if (Array.isArray(left)) {
        return !left.some((item) => areEqual(item, right))
      }
      return !toText(left).includes(toText(right))
    }
    case "starts_with":
      return toText(left).startsWith(toText(right))
    case "ends_with":
      return toText(left).endsWith(toText(right))
    case "is_empty":
      return isValueEmpty(left)
    case "is_not_empty":
      return !isValueEmpty(left)
    case "is_true":
      return isValueTruthy(left)
    case "is_false":
      return !isValueTruthy(left)
    case "regex": {
      const pattern = toText(right)
      if (!pattern || pattern.length > MAX_REGEX_LENGTH) {
        throw new ActionError(
          "Regex pattern must be between 1 and 500 characters"
        )
      }
      try {
        return new RegExp(pattern).test(toText(left))
      } catch {
        throw new ActionError(`Invalid regular expression: ${pattern}`)
      }
    }
    default:
      throw new ActionError(
        `Unsupported condition operator: ${String(operator)}`
      )
  }
}

export function normalizeConditionRules(raw: unknown): ConditionRule[] {
  if (!Array.isArray(raw)) return []
  return raw.filter(isRecord).map((rule) => ({
    left: toText(rule.left),
    operator: (typeof rule.operator === "string"
      ? rule.operator
      : "equals") as ConditionOperator,
    ...(rule.right !== undefined ? { right: toText(rule.right) } : {}),
  }))
}

export const conditionOutputHandles: NodeOutputHandle[] = [
  { id: "true", label: "True", tone: "success" },
  { id: "false", label: "False", tone: "destructive" },
]

export async function condition(
  input: ActionInput
): Promise<{ value: boolean; branch: "true" | "false"; results: boolean[] }> {
  const rawRules = Array.isArray(input.rules) ? input.rules : []
  const rules = rawRules.filter(isRecord)
  if (rules.length === 0) {
    throw new ActionError("Condition needs at least one rule")
  }

  const matchMode = readString(input, "match") === "any" ? "any" : "all"
  const results = rules.map((rule) => {
    const operator = (
      typeof rule.operator === "string" ? rule.operator : "equals"
    ) as ConditionOperator
    return evaluateRule(rule.left, operator, rule.right)
  })

  const value =
    matchMode === "any" ? results.some(Boolean) : results.every(Boolean)

  return {
    value,
    branch: value ? "true" : "false",
    results,
  }
}

export const conditionConfig: ActionConfigField[] = [
  {
    name: "match",
    label: "Match",
    type: "select",
    required: true,
    default: "all",
    options: [
      { label: "All rules match (AND)", value: "all" },
      { label: "Any rule matches (OR)", value: "any" },
    ],
  },
  {
    name: "rules",
    label: "Rules",
    type: "rules",
    required: true,
    default: [{ left: "", operator: "equals", right: "" }],
    description:
      "Connect the True and False outputs on the canvas to route each branch.",
  },
]
