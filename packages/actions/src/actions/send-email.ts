import type { ActionConfigField, ActionInput, ExecutionContext } from "../types"
import { ActionError, isRecord, readString } from "../utils"

function parseRecipients(raw: string | undefined): string[] {
  if (!raw) return []
  return raw
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean)
}

function htmlToText(html: string): string {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|h[1-6]|li|tr|section|article|header|footer)>/gi, "\n")
    .replace(/<\/(td|th)>/gi, " ")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/[ \t]{2,}/g, " ")
    .trim()
}

export async function sendEmail(
  input: ActionInput,
  context: ExecutionContext
): Promise<{ id: string; to: string | string[]; subject: string }> {
  const apiKey = context.credentials.apiKey
  const from =
    readString(input, "from")?.trim() || context.credentials.fromEmail

  if (!apiKey) {
    throw new ActionError(
      "Resend API key is not configured. Select a valid Resend credential."
    )
  }
  if (!from) {
    throw new ActionError(
      "Sender email is not configured. Set a default sender in the Resend credential or override From."
    )
  }

  const to = parseRecipients(readString(input, "to"))
  if (to.length === 0) {
    throw new ActionError("Recipient (To) is required")
  }

  const subject = readString(input, "subject")?.trim() ?? ""
  if (!subject) {
    throw new ActionError("Subject is required")
  }

  const body = readString(input, "body") ?? ""
  if (!body.trim()) {
    throw new ActionError("Email body is required")
  }

  const format = readString(input, "format") === "html" ? "html" : "text"
  const cc = parseRecipients(readString(input, "cc"))
  const bcc = parseRecipients(readString(input, "bcc"))
  const replyTo = readString(input, "replyTo")?.trim()
  const textFallback = format === "html" ? htmlToText(body) : ""

  const payload: Record<string, unknown> = {
    from,
    to: to.length === 1 ? to[0] : to,
    subject,
    [format]: body,
    ...(textFallback ? { text: textFallback } : {}),
    ...(cc.length > 0 && { cc }),
    ...(bcc.length > 0 && { bcc }),
    ...(replyTo && { reply_to: replyTo }),
  }

  const response = await (context.fetch ?? fetch)(
    "https://api.resend.com/emails",
    {
      method: "POST",
      headers: {
        authorization: `Bearer ${apiKey}`,
        "content-type": "application/json",
      },
      body: JSON.stringify(payload),
      signal: context.signal,
    }
  )

  const data: unknown = await response.json().catch(() => null)
  if (!response.ok) {
    const message =
      isRecord(data) && typeof data.message === "string" ? data.message : ""
    throw new ActionError(message || "Failed to send email")
  }
  if (!isRecord(data) || typeof data.id !== "string") {
    throw new ActionError("Resend returned an unexpected response")
  }

  return {
    id: data.id,
    to: to.length === 1 ? to[0]! : to,
    subject,
  }
}

export const sendEmailConfig: ActionConfigField[] = [
  {
    name: "to",
    label: "To",
    type: "text",
    required: true,
    placeholder: "user@example.com or {{Step.body.email}}",
    description: "Comma-separated for multiple recipients.",
  },
  {
    name: "cc",
    label: "CC",
    type: "text",
    placeholder: "team@example.com",
  },
  {
    name: "bcc",
    label: "BCC",
    type: "text",
    placeholder: "archive@example.com",
  },
  {
    name: "replyTo",
    label: "Reply-To",
    type: "text",
    placeholder: "support@example.com",
  },
  {
    name: "from",
    label: "From override",
    type: "text",
    placeholder: "Leave blank to use the credential's default sender",
  },
  {
    name: "subject",
    label: "Subject",
    type: "text",
    required: true,
    placeholder: "Subject or {{Step.body.title}}",
  },
  {
    name: "format",
    label: "Format",
    type: "select",
    required: true,
    default: "text",
    options: [
      { label: "Plain text", value: "text" },
      { label: "HTML", value: "html" },
    ],
  },
  {
    name: "body",
    label: "Body",
    type: "textarea",
    required: true,
    placeholder: "Email content or {{Step.body.message}}",
  },
]
