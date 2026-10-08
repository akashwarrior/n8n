import type { FieldCondition } from "./types"

export class ActionError extends Error {
  constructor(
    message: string,
    readonly output?: unknown
  ) {
    super(message)
    this.name = "ActionError"
  }
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

export function toText(value: unknown): string {
  if (value == null) return ""
  return typeof value === "object" ? JSON.stringify(value) : String(value)
}

export function isValidJson(value: string): boolean {
  try {
    JSON.parse(value)
    return true
  } catch {
    return false
  }
}

export function parseJson<T = Record<string, unknown>>(value: unknown): T {
  if (typeof value !== "string") {
    return (value !== undefined && value !== null ? value : {}) as T
  }
  if (value.trim() === "") {
    return {} as T
  }
  try {
    return JSON.parse(value) as T
  } catch {
    return {} as T
  }
}

export function parseJsonRecord(
  value: unknown,
  label: string
): Record<string, string> {
  if (value === undefined || value === null) return {}
  if (typeof value === "string" && value.trim() === "") return {}

  let parsed: unknown = value
  if (typeof value === "string") {
    try {
      parsed = JSON.parse(value)
    } catch {
      throw new ActionError(`${label} must be a valid JSON object`)
    }
  }

  if (!isRecord(parsed)) {
    throw new ActionError(`${label} must be a valid JSON object`)
  }

  const out: Record<string, string> = {}
  for (const [key, val] of Object.entries(parsed)) {
    if (val !== undefined && val !== null) {
      out[key] = String(val)
    }
  }
  return out
}

export function parseJsonHeaders(value: unknown): Record<string, string> {
  return parseJsonRecord(value, "Headers")
}

export function readString(
  input: Record<string, unknown>,
  key: string
): string | undefined {
  const value = input[key]
  if (typeof value === "string") return value
  if (typeof value === "number" || typeof value === "boolean") {
    return String(value)
  }
  return undefined
}

export function readNumber(
  input: Record<string, unknown>,
  key: string
): number | undefined {
  const value = input[key]
  if (typeof value === "number")
    return Number.isFinite(value) ? value : undefined
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value)
    return Number.isFinite(parsed) ? parsed : undefined
  }
  return undefined
}

export function readBoolean(
  input: Record<string, unknown>,
  key: string,
  fallback = false
): boolean {
  const value = input[key]
  if (typeof value === "boolean") return value
  if (typeof value === "string") {
    const lower = value.trim().toLowerCase()
    if (lower === "true") return true
    if (lower === "false") return false
  }
  return fallback
}

export function isFieldVisible(
  showWhen: FieldCondition | undefined,
  config: Record<string, unknown> | undefined,
  defaults?: Record<string, unknown>
): boolean {
  if (!showWhen) return true
  const raw = config?.[showWhen.field] ?? defaults?.[showWhen.field]
  const current = raw == null ? "" : String(raw)
  return showWhen.values.includes(current)
}

export function toBase64(text: string): string {
  const bytes = new TextEncoder().encode(text)
  let binary = ""
  for (const byte of bytes) {
    binary += String.fromCharCode(byte)
  }
  return btoa(binary)
}

export function sleepWithSignal(
  ms: number,
  signal?: AbortSignal
): Promise<void> {
  if (ms <= 0) return Promise.resolve()
  if (signal?.aborted) {
    return Promise.reject(new ActionError("Step was cancelled"))
  }

  return new Promise((resolve, reject) => {
    const onAbort = () => {
      clearTimeout(timer)
      reject(new ActionError("Step was cancelled"))
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort)
      resolve()
    }, ms)
    signal?.addEventListener("abort", onAbort, { once: true })
  })
}
