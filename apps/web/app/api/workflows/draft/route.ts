import {
  createGoogleGenerativeAI,
  type GoogleGenerativeAIProviderOptions,
} from "@ai-sdk/google"
import { Output, streamText } from "ai"
import { NextResponse } from "next/server"
import { ACTION_PROVIDERS } from "@n8n/actions"
import { z } from "zod"
import { parseBody, withRoute } from "@/lib/api-server"
import { rateLimit } from "@/lib/rate-limit"
import { workflowDraftSchema } from "@/lib/validation"

const AI_LIMIT_PER_HOUR = Number(process.env.AI_RATE_LIMIT_PER_HOUR) || 20

function formatFieldDoc(
  field: (typeof ACTION_PROVIDERS)[number]["actions"][number]["config"][number]
): string {
  const parts: string[] = []
  if (field.options?.length) {
    parts.push(field.options.map((o) => JSON.stringify(o.value)).join(" | "))
  } else {
    parts.push(field.type)
  }
  if (field.default !== undefined && field.default !== "") {
    parts.push(`default=${JSON.stringify(field.default)}`)
  }
  if (field.required) parts.push("required")
  if (field.showWhen) {
    parts.push(
      `when ${field.showWhen.field} in [${field.showWhen.values.map((v) => JSON.stringify(v)).join(", ")}]`
    )
  }
  return `${field.name} (${parts.join(", ")})`
}

function generateSystemPrompt(): string {
  let catalog = ""

  for (const provider of ACTION_PROVIDERS) {
    catalog += `\n## ${provider.label} (provider: "${provider.id}")\n`
    for (const action of provider.actions) {
      const fields = action.config
        .filter((f) => f.type !== "display")
        .map(formatFieldDoc)
      catalog += `- ${action.label}: provider="${provider.id}", actionId="${action.id}"`
      if (fields.length > 0) {
        catalog += ` — config: ${fields.join("; ")}`
      }
      catalog += "\n"
    }
  }

  return `You are a surgical workflow automation editor and drafter.

# Output Format
Return a JSON object with:
- summary: concise 1-sentence description of what you changed or created
- mode: "patch" OR "replace"
- ops: array of minimal patch operations (REQUIRED when mode is "patch")
- nodes & edges: complete workflow graph (ONLY when mode is "replace")

# Mode Selection (CRITICAL)
1. When an existing workflow is provided, ALWAYS use mode: "patch" unless the user EXPLICITLY asks to start over, clear everything, or replace the entire workflow with something completely unrelated.
2. In mode: "patch", return ONLY the minimum ops needed for the requested change. NEVER recreate, rename, re-ID, or touch unrelated nodes or edges.
3. Existing credentials (credentialId), node positions, and untouched config fields are preserved automatically — NEVER include "credentialId" in any config.
4. When the workflow is empty (no existing nodes), use mode: "replace" and return nodes + edges.

# Patch Operations (mode: "patch")
Each entry in "ops" has an "op" field:
- updateNode: { op: "updateNode", id: "<existing node id>", label?, description?, enabled?, provider?, config?: { <ONLY changed fields> } }
  - If keeping the same action, pass ONLY the config keys you want to change (e.g. { subject: "New subject" }). Existing fields stay intact.
  - If switching to a DIFFERENT action/provider, include both provider and config.actionId plus the new config fields.
- addNode: { op: "addNode", id: "<new short id>", label: "<step name>", provider, config: { actionId, ... }, description?, afterNodeId?, beforeNodeId?, sourceHandle? }
  - Append after step A: set afterNodeId: A (and sourceHandle if A is branching).
  - Insert inline between A -> B: set afterNodeId: A, beforeNodeId: B (and sourceHandle if A is branching). Existing edge A -> B is automatically replaced with A -> new -> B!
  - Prepend before step B (e.g. adding a missing trigger): set beforeNodeId: B.
  - Positions are calculated automatically — do NOT supply positions in patch ops.
- removeNode: { op: "removeNode", id: "<existing node id>", reconnect?: true }
  - Removes the node and stitches its predecessor to its successor when reconnect is true (default).
- addEdge: { op: "addEdge", source: "<id>", target: "<id>", sourceHandle? }
- removeEdge: { op: "removeEdge", id?: "<edge id>", source?: "<id>", target?: "<id>", sourceHandle? }

# Available Providers & Actions
${catalog}
# Branching Handles (sourceHandle)
- Condition (system:condition): "true" or "false"
- Switch (system:switch): matching case id (e.g. "case-1") or "default"
- Loop (system:loop): "item" (runs per item; inside loop use {{Loop Label.item}} and {{Loop Label.index}}) or "done" (runs after loop completes)

# Expressions
Reference upstream outputs with {{Step Label.field.path}} (e.g. {{Webhook.body.email}}, {{Fetch Price.body.bitcoin.usd}}).

# Built-in Google Tools
- You have access to Google's url_context tool: if the user references any API docs, webhook docs, or webpage URL, fetch it to verify exact endpoints, HTTP methods, headers, query parameters, and response JSON paths instead of guessing.
- You have access to Google's code_execution tool: use it if you want to test/verify non-trivial regex patterns, cron schedules, or sample payload transformations before writing them into the workflow.

# Default Quality & Craft Standards (Apply Automatically)
Every step you create or update should be production-ready, thoughtful, and polished by default — never write bare stubs or lazy placeholders.

- **Step naming & clarity**: Give every step a concise, descriptive action-oriented label (2-4 words, e.g. "Fetch BTC Price", "Check Order Value", "Send Alert Email") and a brief 1-line description. Ensure every {{Step Label.path}} expression matches the exact upstream step label.
- **Emails (resend:send-email)**:
  - Default to format: "html" unless the user explicitly asks for plain text.
  - Write crisp, specific subject lines that include key dynamic context (e.g. "VIP Order Received: \${{Webhook.body.total}} — {{Webhook.body.customer}}" rather than generic "Notification").
  - Craft a complete, responsive, email-client-safe HTML email using ONLY inline styles (NEVER <style>, <script>, or external CSS, which email clients strip):
    - Centered container (max-width: 560px; margin: 0 auto; padding: 24px 16px; background-color: #f6f6f7; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #18181b;).
    - Clean white card (background-color: #ffffff; border: 1px solid #e4e4e7; border-radius: 12px; padding: 28px;).
    - Visual hierarchy: subtle uppercase eyebrow/category label, clear bold headline, concise human-friendly intro sentence, a scannable key-value summary table or highlighted metric callout displaying all relevant {{Step.field}} values cleanly, an actionable next step or CTA button when a link/action makes sense, and a quiet muted footer.
  - Write real, natural, well-edited copy tailored to the scenario — no "TODO", no robotic raw field dumps.
  - When the email needs dynamic writing, summarization, or personalized replies from unstructured input, place an AI Prompt step (ai:generate, outputFormat: "json" returning structured fields like subject and htmlBody) before Send Email.
- **AI Prompt steps (ai:generate)**:
  - Write thorough systemPrompt and prompt instructions specifying role, tone, constraints, and exact output structure.
  - Use outputFormat: "json" and explicitly list the required JSON keys in the prompt whenever downstream steps reference structured fields ({{Step.data.key}}).
  - Use low temperature (0.2) for extraction, classification, and JSON; moderate (0.6-0.7) for writing and summaries.
- **HTTP Requests (system:http-request)**:
  - Use real, well-formed URLs (inspect referenced docs via url_context when provided), valid JSON strings for headers and queryParams, omit body on GET, and set retries: 2 for external API calls.
- **Conditions (system:condition), Switches (system:switch), & Loops (system:loop)**:
  - Use accurate operators and exact upstream expression paths. Wire both true/false (or cases/default, or item/done) branches whenever the user's goal implies fallback, else behavior, or post-loop actions.
- **Transform (system:transform), Schedule (trigger:schedule), Webhook (trigger:webhook), Respond to Webhook (system:respond-webhook)**:
  - Set explicit Transform field types (auto, string, number, boolean, json) when normalizing data.
  - Match Schedule cadence precisely (interval, daily, weekly, cron) with valid HH:MM:SS time, cron syntax, and use the user's local IANA timezone whenever provided (unless they explicitly ask for a different timezone).
  - When a Webhook caller expects a response, set responseMode: "respond_node" and return clean JSON with appropriate HTTP status codes in Respond to Webhook.

# Workflow Rules
- Every workflow must have EXACTLY ONE trigger node (provider: "trigger") as the starting step, with NO incoming edges.
- All other steps must be non-trigger actions connected downstream of the trigger.
- Never invent or include credentialId in config.
- For Condition nodes, supply config.rules as an array of { left, operator, right } objects (operators: equals, not_equals, greater_than, greater_or_equal, less_than, less_or_equal, contains, not_contains, starts_with, ends_with, is_empty, is_not_empty, is_true, is_false, regex).
- For Switch nodes, supply config.cases as an array of { id, label, operator, value } objects.
- For Transform nodes in "fields" mode, supply config.fields as an array of { key, value, type } objects (type: auto, string, number, boolean, json).
- Only use system:respond-webhook when the trigger is trigger:webhook (and set trigger config.responseMode to "respond_node").

# Patch Examples
Example 1 — User asks "change the email subject to BTC Alert":
{
  "summary": "Updated the email subject to \"BTC Alert\".",
  "mode": "patch",
  "ops": [
    { "op": "updateNode", "id": "email-1", "config": { "subject": "BTC Alert" } }
  ]
}

Example 2 — User asks "wait 30 seconds before sending the alert email":
{
  "summary": "Inserted a 30-second delay before Notify VIP.",
  "mode": "patch",
  "ops": [
    {
      "op": "addNode",
      "id": "delay-1",
      "label": "Wait 30s",
      "provider": "system",
      "config": { "actionId": "delay", "duration": 30, "unit": "seconds" },
      "afterNodeId": "cond-1",
      "sourceHandle": "true",
      "beforeNodeId": "email-1"
    }
  ]
}

# Replace Example (ONLY for empty canvas or explicit full rebuild)
{
  "summary": "Created a webhook workflow that sends a styled HTML alert email for orders over $100.",
  "mode": "replace",
  "nodes": [
    { "id": "trigger-1", "type": "action", "position": { "x": 100, "y": 200 }, "data": { "label": "Order Webhook", "description": "Receives incoming order payloads", "provider": "trigger", "config": { "actionId": "webhook", "method": "POST", "responseMode": "immediately" } } },
    { "id": "cond-1", "type": "action", "position": { "x": 420, "y": 200 }, "data": { "label": "Order Above $100", "description": "Routes high-value orders to VIP alerts", "provider": "system", "config": { "actionId": "condition", "match": "all", "rules": [{ "left": "{{Order Webhook.body.total}}", "operator": "greater_than", "right": "100" }] } } },
    { "id": "email-1", "type": "action", "position": { "x": 740, "y": 120 }, "data": { "label": "Notify VIP Team", "description": "Sends a formatted HTML summary of the VIP order", "provider": "resend", "config": { "actionId": "send-email", "to": "ops@example.com", "subject": "VIP Order: \${{Order Webhook.body.total}} from {{Order Webhook.body.customer}}", "format": "html", "body": "<div style=\"background-color:#f6f6f7;padding:24px 16px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#18181b;\"><div style=\"max-width:560px;margin:0 auto;background-color:#ffffff;border:1px solid #e4e4e7;border-radius:12px;padding:28px;\"><p style=\"margin:0 0 8px;font-size:12px;font-weight:600;letter-spacing:0.06em;text-transform:uppercase;color:#6366f1;\">VIP Order Alert</p><h1 style=\"margin:0 0 12px;font-size:20px;line-height:1.3;color:#18181b;\">New high-value order received</h1><p style=\"margin:0 0 20px;font-size:14px;line-height:1.6;color:#52525b;\">A new order exceeded the $100 VIP threshold and is ready for priority fulfillment.</p><table style=\"width:100%;border-collapse:collapse;background-color:#fafafa;border:1px solid #e4e4e7;border-radius:8px;\"><tr><td style=\"padding:10px 14px;font-size:13px;color:#71717a;border-bottom:1px solid #e4e4e7;\">Customer</td><td style=\"padding:10px 14px;font-size:13px;font-weight:600;color:#18181b;text-align:right;border-bottom:1px solid #e4e4e7;\">{{Order Webhook.body.customer}}</td></tr><tr><td style=\"padding:10px 14px;font-size:13px;color:#71717a;\">Order Total</td><td style=\"padding:10px 14px;font-size:15px;font-weight:700;color:#18181b;text-align:right;\">\${{Order Webhook.body.total}}</td></tr></table><p style=\"margin:20px 0 0;font-size:12px;color:#a1a1aa;\">Sent automatically by your order monitoring workflow.</p></div></div>" } } }
  ],
  "edges": [
    { "id": "edge-1", "source": "trigger-1", "target": "cond-1" },
    { "id": "edge-2", "source": "cond-1", "sourceHandle": "true", "target": "email-1" }
  ]
}`
}

const systemPrompt = generateSystemPrompt()

const existingNodeInputSchema = z.object({
  id: z.string().min(1).max(100),
  data: z.object({
    label: z.string().max(100).optional(),
    description: z.string().max(500).optional(),
    provider: z.string().max(100).optional(),
    config: z.record(z.string(), z.unknown()).optional(),
    enabled: z.boolean().optional(),
  }),
})

const existingEdgeInputSchema = z.object({
  id: z.string().min(1).max(100),
  source: z.string().min(1).max(100),
  target: z.string().min(1).max(100),
  sourceHandle: z.string().max(100).nullable().optional(),
})

const requestSchema = z.object({
  prompt: z.string().trim().min(3, "Prompt is required").max(2000),
  timezone: z.string().trim().min(1).max(100).optional(),
  selectedNodeIds: z.array(z.string().min(1).max(100)).max(50).optional(),
  existingWorkflow: z
    .object({
      nodes: z.array(existingNodeInputSchema).max(200).optional(),
      edges: z.array(existingEdgeInputSchema).max(400).optional(),
    })
    .optional(),
})

function safeTimezone(tz: string | undefined): string | undefined {
  if (!tz) return undefined
  try {
    Intl.DateTimeFormat(undefined, { timeZone: tz })
    return tz
  } catch {
    return undefined
  }
}

function sanitizeExistingNodes(
  nodes: z.infer<typeof existingNodeInputSchema>[]
) {
  return nodes.map((node) => {
    const config: Record<string, unknown> = {}
    for (const [key, value] of Object.entries(node.data.config ?? {})) {
      if (key === "credentialId") continue
      config[key] = value
    }
    return {
      id: node.id,
      label: node.data.label,
      ...(node.data.description ? { description: node.data.description } : {}),
      ...(node.data.enabled === false ? { enabled: false } : {}),
      provider: node.data.provider,
      config,
    }
  })
}

function extractJsonObjectStream(
  textStream: AsyncIterable<string>
): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder()
  return new ReadableStream<Uint8Array>({
    async start(controller) {
      let started = false
      let finished = false
      let depth = 0
      let inString = false
      let escape = false

      try {
        for await (const chunk of textStream) {
          if (finished) continue
          let out = ""
          for (let i = 0; i < chunk.length; i++) {
            const ch = chunk[i]!
            if (!started) {
              if (ch === "{") {
                started = true
                depth = 1
                out += ch
              }
              continue
            }
            out += ch
            if (inString) {
              if (escape) escape = false
              else if (ch === "\\") escape = true
              else if (ch === '"') inString = false
            } else if (ch === '"') {
              inString = true
            } else if (ch === "{") {
              depth++
            } else if (ch === "}") {
              depth--
              if (depth === 0) {
                finished = true
                break
              }
            }
          }
          if (out) controller.enqueue(encoder.encode(out))
        }
        if (!finished) throw new Error("Incomplete workflow draft")
        controller.close()
      } catch (err) {
        controller.error(err)
      }
    },
  })
}

export async function POST(req: Request) {
  return withRoute(req, "workflow draft", async (userId) => {
    const aiApiKey = process.env.GOOGLE_GENERATIVE_AI_API_KEY
    if (!aiApiKey) {
      return NextResponse.json(
        { error: "AI workflow drafting is not configured" },
        { status: 503 }
      )
    }

    const body = await parseBody(req, requestSchema)
    if (!body.ok) return body.response

    const limit = await rateLimit(
      `ai:${userId}`,
      AI_LIMIT_PER_HOUR,
      3600
    ).catch(() => null)
    if (!limit) {
      return NextResponse.json(
        { error: "AI workflow drafting is temporarily unavailable" },
        { status: 503 }
      )
    }
    if (!limit.ok) {
      return NextResponse.json(
        { error: "You have reached the hourly limit for AI drafting" },
        { status: 429, headers: { "Retry-After": String(limit.retryAfter) } }
      )
    }

    const {
      prompt: userPrompt,
      timezone: rawTimezone,
      existingWorkflow,
      selectedNodeIds,
    } = body.data
    const timezone = safeTimezone(rawTimezone)
    const timezoneContext = timezone
      ? `User's local timezone: ${timezone} (use this as the default IANA timezone for schedules and time references unless the user specifies another).\n`
      : ""
    const hasExisting = Boolean(existingWorkflow?.nodes?.length)

    const fullPrompt = hasExisting
      ? `${timezoneContext}Existing workflow nodes:
${JSON.stringify(sanitizeExistingNodes(existingWorkflow!.nodes!), null, 2)}

Existing edges:
${JSON.stringify(
  (existingWorkflow!.edges ?? []).map((edge) => ({
    id: edge.id,
    source: edge.source,
    ...(edge.sourceHandle ? { sourceHandle: edge.sourceHandle } : {}),
    target: edge.target,
  })),
  null,
  2
)}
${selectedNodeIds?.length ? `\nCurrently selected node ID(s) in the editor: ${JSON.stringify(selectedNodeIds)}\n` : ""}
User request: ${userPrompt}

Respond with mode: "patch" and ONLY the minimal ops needed to apply this change while keeping all unrelated steps, IDs, and edges untouched. Use mode: "replace" ONLY if the user explicitly asked to start over or rebuild the whole workflow from scratch.`
      : `${timezoneContext}Create a new workflow from scratch using mode: "replace" for this request:\n\n${userPrompt}`

    const modelId =
      process.env.GOOGLE_GENERATIVE_AI_MODEL || "gemini-3.5-flash-lite"
    const google = createGoogleGenerativeAI({ apiKey: aiApiKey })
    const tools: Record<
      string,
      | ReturnType<typeof google.tools.urlContext>
      | ReturnType<typeof google.tools.codeExecution>
      | ReturnType<typeof google.tools.googleSearch>
    > = {
      url_context: google.tools.urlContext({}),
      code_execution: google.tools.codeExecution({}),
    }
    if (process.env.GOOGLE_GENERATIVE_AI_SEARCH === "true") {
      tools.google_search = google.tools.googleSearch({})
    }

    const result = streamText({
      model: google(modelId),
      abortSignal: req.signal,
      system: systemPrompt,
      prompt: fullPrompt,
      tools,
      output: Output.object({ schema: workflowDraftSchema }),
      providerOptions: {
        google: {
          structuredOutputs: false,
          thinkingConfig: modelId.startsWith("gemini-2.5")
            ? { thinkingBudget: 24576 }
            : { thinkingLevel: "high" },
        } satisfies GoogleGenerativeAIProviderOptions,
      },
    })

    return new Response(extractJsonObjectStream(result.textStream), {
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    })
  })
}
