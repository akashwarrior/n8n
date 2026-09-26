import type { ActionConfigField } from "../../types";
import { parseJson, isRecord } from "../../utils";

export function buildWebhookPayload(
  config: Record<string, unknown> = {},
  incoming?: unknown,
): Record<string, unknown> {
  const headers = parseJson(config.httpHeaders);
  const responseBody = parseJson(config.webhookResponse);

  const payload =
    incoming ?? (Object.keys(responseBody).length > 0 ? responseBody : {});

  return {
    event: "webhook",
    method: config.httpMethod ?? "POST",
    headers,
    body: isRecord(payload) ? payload : { data: payload },
  };
}

export const webhookConfig: ActionConfigField[] = [
  {
    name: "httpMethod",
    label: "HTTP Method",
    type: "select",
    required: true,
    default: "POST",
    options: [
      { label: "GET", value: "GET" },
      { label: "POST", value: "POST" },
    ],
  },
  {
    name: "webhookUrl",
    label: "Webhook URL",
    type: "display",
  },
  {
    name: "httpHeaders",
    label: "Request Headers (Optional)",
    type: "json",
    default: "{}",
  },
  {
    name: "webhookResponse",
    label: "Response Body (Optional)",
    type: "json",
    default: "{}",
    description: "Enter a sample JSON payload to test the webhook trigger.",
  },
] as const;
