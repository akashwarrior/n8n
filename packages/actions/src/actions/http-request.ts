import type { ActionConfigField, ActionInput, ExecutionContext } from "../types"
import {
  ActionError,
  isValidJson,
  parseJsonHeaders,
  parseJsonRecord,
  readBoolean,
  readNumber,
  readString,
  sleepWithSignal,
  toBase64,
} from "../utils"

const MAX_RESPONSE_BYTES = 1_000_000
const HTTP_METHODS = new Set(["GET", "POST", "PUT", "PATCH", "DELETE"])
const RETRYABLE_STATUSES = new Set([408, 429, 500, 502, 503, 504])

type HttpRequestOutput = {
  ok: boolean
  status: number
  headers: Record<string, string>
  body: unknown
}

function parseUrl(endpoint: string | undefined): URL {
  if (!endpoint) throw new ActionError("URL is not configured")
  try {
    const url = new URL(endpoint)
    if (url.protocol === "http:" || url.protocol === "https:") return url
  } catch {}
  throw new ActionError("URL must be a valid HTTP or HTTPS address")
}

function parseMethod(method: string | undefined): string {
  const upper = (method || "GET").toUpperCase()
  if (!HTTP_METHODS.has(upper)) {
    throw new ActionError(`Unsupported HTTP method: ${upper}`)
  }
  return upper
}

function hasHeader(headers: Record<string, string>, name: string): boolean {
  const lower = name.toLowerCase()
  return Object.keys(headers).some((key) => key.toLowerCase() === lower)
}

function applyHttpCredentials(
  headers: Record<string, string>,
  credentials: Record<string, string>
) {
  const authType = credentials.authType
  if (!authType) return

  if (authType === "bearer" && credentials.token) {
    if (!hasHeader(headers, "authorization")) {
      headers.authorization = `Bearer ${credentials.token}`
    }
    return
  }

  if (authType === "header" && credentials.headerName && credentials.token) {
    if (!hasHeader(headers, credentials.headerName)) {
      headers[credentials.headerName] = credentials.token
    }
    return
  }

  if (authType === "basic" && (credentials.username || credentials.password)) {
    if (!hasHeader(headers, "authorization")) {
      const encoded = toBase64(
        `${credentials.username ?? ""}:${credentials.password ?? ""}`
      )
      headers.authorization = `Basic ${encoded}`
    }
  }
}

async function readCappedText(response: Response) {
  if (!response.body) return { text: await response.text(), truncated: false }

  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let text = ""
  let received = 0
  let truncated = false

  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    received += value.byteLength
    if (received > MAX_RESPONSE_BYTES) {
      const keep = value.byteLength - (received - MAX_RESPONSE_BYTES)
      text += decoder.decode(value.subarray(0, keep))
      truncated = true
      await reader.cancel()
      break
    }
    text += decoder.decode(value, { stream: true })
  }

  return { text: text + decoder.decode(), truncated }
}

function parseBody(text: string, truncated: boolean): unknown {
  if (truncated) return `${text}\n…[truncated]`
  try {
    return JSON.parse(text)
  } catch {
    return text
  }
}

function serializePayload(
  rawBody: unknown,
  method: string
): string | undefined {
  if (method === "GET") return undefined
  if (rawBody === undefined || rawBody === null) return undefined
  if (typeof rawBody === "string") {
    return rawBody.trim() ? rawBody : undefined
  }
  return JSON.stringify(rawBody)
}

function createAttemptSignal(
  parentSignal: AbortSignal | undefined,
  timeoutMs: number
): AbortSignal {
  const timeout = AbortSignal.timeout(timeoutMs)
  return parentSignal ? AbortSignal.any([parentSignal, timeout]) : timeout
}

export function httpRequestTiming(input: ActionInput) {
  const retries = Math.min(
    Math.max(Math.trunc(readNumber(input, "retries") ?? 0), 0),
    3
  )
  const timeoutMs = Math.min(
    Math.max(Math.trunc(readNumber(input, "timeoutMs") ?? 15_000), 1_000),
    60_000
  )
  return { retries, timeoutMs }
}

export async function httpRequest(
  input: ActionInput,
  context: ExecutionContext
): Promise<HttpRequestOutput> {
  const url = parseUrl(readString(input, "url"))
  const method = parseMethod(readString(input, "method"))
  const queryParams = parseJsonRecord(input.queryParams, "Query parameters")
  for (const [key, value] of Object.entries(queryParams)) {
    url.searchParams.set(key, value)
  }

  const headers = parseJsonHeaders(input.headers)
  applyHttpCredentials(headers, context.credentials)

  const payload = serializePayload(input.body, method)
  if (payload !== undefined && !hasHeader(headers, "content-type")) {
    headers["content-type"] = isValidJson(payload)
      ? "application/json"
      : "text/plain"
  }

  const { retries, timeoutMs } = httpRequestTiming(input)
  const continueOnError = readBoolean(input, "continueOnError", false)
  const doFetch = context.fetch ?? fetch

  for (let attempt = 0; ; attempt++) {
    if (attempt > 0) {
      await sleepWithSignal(300 * 2 ** (attempt - 1), context.signal)
    }

    let response: Response
    let body: unknown
    try {
      response = await doFetch(url, {
        method,
        headers,
        body: payload,
        signal: createAttemptSignal(context.signal, timeoutMs),
      })

      if (attempt < retries && RETRYABLE_STATUSES.has(response.status)) {
        await response.body?.cancel().catch(() => {})
        continue
      }

      const { text, truncated } = await readCappedText(response)
      body = parseBody(text, truncated)
    } catch (error) {
      if (attempt < retries && !context.signal?.aborted) continue
      throw new ActionError(
        `Failed to make HTTP request: ${error instanceof Error ? error.message : "Unknown error"}`
      )
    }

    const output = {
      ok: response.ok,
      status: response.status,
      headers: Object.fromEntries(response.headers),
      body,
    }
    if (!response.ok && !continueOnError) {
      throw new ActionError(
        `HTTP request failed with status ${response.status}`,
        output
      )
    }
    return output
  }
}

export const httpRequestConfig: ActionConfigField[] = [
  {
    name: "method",
    label: "Method",
    type: "select",
    required: true,
    default: "POST",
    options: [
      { label: "GET", value: "GET" },
      { label: "POST", value: "POST" },
      { label: "PUT", value: "PUT" },
      { label: "PATCH", value: "PATCH" },
      { label: "DELETE", value: "DELETE" },
    ],
  },
  {
    name: "url",
    label: "URL",
    type: "text",
    required: true,
    placeholder: "https://api.example.com/endpoint or {{Step.body.url}}",
  },
  {
    name: "queryParams",
    label: "Query parameters",
    type: "json",
    default: "{}",
    description: "Optional key-value pairs appended to the URL.",
  },
  {
    name: "headers",
    label: "Headers",
    type: "json",
    default: "{}",
    description:
      "Additional request headers. Use Authentication above for API keys or tokens.",
  },
  {
    name: "body",
    label: "Body",
    type: "json",
    default: "{}",
    description: "JSON or text payload sent with the request.",
    showWhen: { field: "method", values: ["POST", "PUT", "PATCH", "DELETE"] },
  },
  {
    name: "retries",
    label: "Retries on failure",
    type: "number",
    default: "0",
    min: 0,
    max: 3,
    description: "Retry network errors, 429 and 5xx responses (0–3).",
  },
  {
    name: "timeoutMs",
    label: "Timeout (ms)",
    type: "number",
    default: "15000",
    min: 1000,
    max: 60000,
  },
  {
    name: "continueOnError",
    label: "Continue on non-2xx status",
    type: "boolean",
    default: false,
    description:
      "Return 4xx/5xx responses instead of failing the step so you can branch on status.",
  },
]
