import type {
  ActionConfigField,
  ActionInput,
  TransformField,
  TransformFieldType,
} from "../types"
import { ActionError, isRecord, readString, toText } from "../utils"

const BLOCKED_KEYS = new Set(["__proto__", "prototype", "constructor"])

export const TRANSFORM_FIELD_TYPES: readonly {
  value: TransformFieldType
  label: string
}[] = [
  { value: "auto", label: "Auto" },
  { value: "string", label: "Text" },
  { value: "number", label: "Number" },
  { value: "boolean", label: "Boolean" },
  { value: "json", label: "JSON" },
]

const DEFAULT_TRANSFORM_FIELDS: TransformField[] = [
  { key: "", value: "", type: "auto" },
]

export function normalizeTransformFields(raw: unknown): TransformField[] {
  if (!Array.isArray(raw)) return []
  return raw.filter(isRecord).map((item) => ({
    key: typeof item.key === "string" ? item.key : "",
    value: toText(item.value),
    type: (typeof item.type === "string"
      ? item.type
      : "auto") as TransformFieldType,
  }))
}

function setByPath(
  target: Record<string, unknown>,
  path: string,
  value: unknown
) {
  const parts = path
    .split(".")
    .map((part) => part.trim())
    .filter(Boolean)
  if (parts.length === 0) throw new ActionError("Field name is required")

  let cursor = target
  for (let i = 0; i < parts.length; i++) {
    const part = parts[i]!
    if (BLOCKED_KEYS.has(part)) {
      throw new ActionError(`Field name "${part}" is not allowed`)
    }
    if (i === parts.length - 1) {
      cursor[part] = value
    } else {
      const next = cursor[part]
      if (!isRecord(next)) {
        cursor[part] = {}
      }
      cursor = cursor[part] as Record<string, unknown>
    }
  }
}

function coerceValue(
  raw: unknown,
  type: TransformFieldType,
  key: string
): unknown {
  if (type === "auto") return raw

  if (type === "string") return toText(raw)

  if (type === "number") {
    if (
      raw === undefined ||
      raw === null ||
      (typeof raw === "string" && !raw.trim())
    ) {
      throw new ActionError(`Field "${key}" could not be converted to a number`)
    }
    const parsed = typeof raw === "number" ? raw : Number(String(raw).trim())
    if (!Number.isFinite(parsed)) {
      throw new ActionError(`Field "${key}" could not be converted to a number`)
    }
    return parsed
  }

  if (type === "boolean") {
    if (typeof raw === "boolean") return raw
    if (typeof raw === "number") return raw !== 0
    const text = String(raw ?? "")
      .trim()
      .toLowerCase()
    if (text === "true" || text === "1" || text === "yes") return true
    if (text === "false" || text === "0" || text === "no" || text === "") {
      return false
    }
    throw new ActionError(`Field "${key}" could not be converted to a boolean`)
  }

  if (type === "json") {
    if (typeof raw !== "string") return raw
    if (!raw.trim()) return null
    try {
      return JSON.parse(raw)
    } catch {
      throw new ActionError(`Field "${key}" is not valid JSON`)
    }
  }

  return raw
}

export async function transform(input: ActionInput): Promise<unknown> {
  const mode = readString(input, "mode") === "json" ? "json" : "fields"

  if (mode === "json") {
    const template = input.template
    if (template === undefined || template === null || template === "") {
      throw new ActionError("JSON template is required")
    }
    if (typeof template !== "string") return template
    try {
      return JSON.parse(template)
    } catch {
      throw new ActionError("JSON template must be valid JSON")
    }
  }

  const rawFields = Array.isArray(input.fields) ? input.fields : []
  const fields = rawFields.filter(isRecord)
  if (fields.length === 0) {
    throw new ActionError("Add at least one field to set")
  }

  let output: Record<string, unknown> = {}
  const source = input.includeSource
  if (isRecord(source)) {
    output = structuredClone(source)
  } else if (typeof source === "string" && source.trim()) {
    try {
      const parsed: unknown = JSON.parse(source)
      if (!isRecord(parsed)) {
        throw new ActionError("Base object must resolve to a JSON object")
      }
      output = parsed
    } catch (error) {
      if (error instanceof ActionError) throw error
      throw new ActionError("Base object must resolve to a JSON object")
    }
  }

  let setCount = 0
  for (const field of fields) {
    const key = typeof field.key === "string" ? field.key.trim() : ""
    if (!key) continue
    const type = (
      typeof field.type === "string" ? field.type : "auto"
    ) as TransformFieldType
    const coerced = coerceValue(field.value, type, key)
    // Subsequent dotted fields must never mutate a referenced upstream output.
    setByPath(
      output,
      key,
      isRecord(coerced) ? structuredClone(coerced) : coerced
    )
    setCount++
  }

  if (setCount === 0) {
    throw new ActionError("Add at least one named field to set")
  }

  return output
}

export const transformConfig: ActionConfigField[] = [
  {
    name: "mode",
    label: "Mode",
    type: "select",
    required: true,
    default: "fields",
    options: [
      { label: "Set fields", value: "fields" },
      { label: "JSON template", value: "json" },
    ],
  },
  {
    name: "includeSource",
    label: "Start from object",
    type: "text",
    placeholder: "Optional, e.g. {{Webhook.body}}",
    description:
      "Leave blank to output only the fields below, or merge onto an existing object.",
    showWhen: { field: "mode", values: ["fields"] },
  },
  {
    name: "fields",
    label: "Fields",
    type: "fields",
    required: true,
    default: DEFAULT_TRANSFORM_FIELDS,
    description: "Use dot paths like customer.email to create nested objects.",
    showWhen: { field: "mode", values: ["fields"] },
  },
  {
    name: "template",
    label: "JSON template",
    type: "json",
    required: true,
    default: "{\n  \n}",
    description: "Build an arbitrary JSON payload using {{Step.field}} values.",
    showWhen: { field: "mode", values: ["json"] },
  },
]
