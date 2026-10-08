import type { ActionConfigField, ActionInput } from "../types"
import { ActionError, parseJsonHeaders, readNumber, readString } from "../utils"

const FORBIDDEN_RESPONSE_HEADERS = new Set([
  "content-length",
  "transfer-encoding",
  "connection",
  "host",
  "keep-alive",
  "set-cookie",
])

export function filterWebhookHeaders(headers: Record<string, string>) {
  return Object.fromEntries(
    Object.entries(headers).filter(
      ([key]) => !FORBIDDEN_RESPONSE_HEADERS.has(key.toLowerCase())
    )
  )
}

export type WebhookResponsePayload = {
  statusCode: number
  contentType: string
  headers: Record<string, string>
  body: unknown
}

export async function respondWebhook(
  input: ActionInput
): Promise<WebhookResponsePayload> {
  const statusCode = Math.trunc(readNumber(input, "statusCode") ?? 200)
  if (statusCode < 200 || statusCode > 599) {
    throw new ActionError("Status code must be between 200 and 599")
  }

  const contentType = readString(input, "contentType") || "application/json"
  const headers = filterWebhookHeaders(parseJsonHeaders(input.headers))

  let body: unknown = input.body ?? ""
  if (contentType === "application/json") {
    if (typeof body === "string") {
      const trimmed = body.trim()
      if (!trimmed) {
        body = {}
      } else {
        try {
          body = JSON.parse(trimmed)
        } catch {
          throw new ActionError(
            "Response body must be valid JSON when Content-Type is application/json"
          )
        }
      }
    }
  } else if (typeof body !== "string") {
    body = JSON.stringify(body)
  }

  return {
    statusCode,
    contentType,
    headers,
    body,
  }
}

export const respondWebhookConfig: ActionConfigField[] = [
  {
    name: "statusCode",
    label: "Status code",
    type: "number",
    required: true,
    default: "200",
    min: 200,
    max: 599,
  },
  {
    name: "contentType",
    label: "Content-Type",
    type: "select",
    required: true,
    default: "application/json",
    options: [
      { label: "JSON (application/json)", value: "application/json" },
      { label: "Plain text (text/plain)", value: "text/plain" },
      { label: "HTML (text/html)", value: "text/html" },
    ],
  },
  {
    name: "headers",
    label: "Response headers",
    type: "json",
    default: "{}",
  },
  {
    name: "body",
    label: "Response body",
    type: "json",
    default: '{\n  "ok": true\n}',
    description:
      "Returned to the caller when the Webhook trigger uses Wait for Respond to Webhook.",
  },
]
