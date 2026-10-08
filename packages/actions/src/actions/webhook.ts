import type { ActionConfigField, ActionInput } from "../types"
import { isRecord, parseJson } from "../utils"

export async function runWebhookTrigger(input: ActionInput) {
  if (isRecord(input.payload)) return { event: "webhook", ...input.payload }
  return {
    event: "webhook",
    method: input.method ?? "POST",
    headers: {},
    query: {},
    body: parseJson(input.sampleBody),
  }
}

export const webhookConfig: ActionConfigField[] = [
  {
    name: "method",
    label: "Method",
    type: "select",
    required: true,
    default: "POST",
    options: [
      { label: "POST", value: "POST" },
      { label: "GET", value: "GET" },
      { label: "PUT", value: "PUT" },
      { label: "PATCH", value: "PATCH" },
      { label: "DELETE", value: "DELETE" },
    ],
  },
  {
    name: "responseMode",
    label: "Response mode",
    type: "select",
    required: true,
    default: "immediately",
    options: [
      { label: "Respond immediately (202)", value: "immediately" },
      { label: "Wait for Respond to Webhook step", value: "respond_node" },
    ],
    description:
      "Choose whether callers get an immediate 202 acknowledgement or wait for a Respond to Webhook step.",
  },
  {
    name: "webhookUrl",
    label: "Webhook URL",
    type: "display",
  },
  {
    name: "sampleBody",
    label: "Sample body",
    type: "json",
    default: "{}",
    description:
      "Used as the request body when the workflow is run manually from the editor.",
  },
]
