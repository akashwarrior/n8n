import type { ActionConfigField, ActionInput, ExecutionContext } from "../types"
import { ActionError, isRecord, readNumber, readString } from "../utils"

type AiOutput = {
  text: string
  data?: unknown
  model: string
  usage?: {
    inputTokens?: number
    outputTokens?: number
  }
}

function stripJsonFence(text: string): string {
  const trimmed = text.trim()
  const match = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i)
  return match ? match[1]!.trim() : trimmed
}

function normalizeBaseUrl(raw: string | undefined, fallback: string): string {
  const target = raw?.trim() || fallback
  try {
    const url = new URL(target)
    if (url.protocol !== "http:" && url.protocol !== "https:") {
      throw new Error("Invalid protocol")
    }
    return target.replace(/\/+$/, "")
  } catch {
    throw new ActionError(
      "AI credential Base URL must be a valid HTTP or HTTPS URL"
    )
  }
}

function buildSystemInstruction(
  systemPrompt: string | undefined,
  jsonMode: boolean,
  jsonSchema: string | undefined
): string {
  const parts: string[] = []
  if (systemPrompt?.trim()) parts.push(systemPrompt.trim())
  if (jsonMode) {
    parts.push(
      "Respond with valid JSON only. Do not wrap the response in markdown."
    )
    if (jsonSchema?.trim() && jsonSchema.trim() !== "{}") {
      parts.push(`Follow this JSON shape:\n${jsonSchema.trim()}`)
    }
  }
  return parts.join("\n\n")
}

async function callOpenAi(params: {
  fetch: typeof fetch
  signal?: AbortSignal
  apiKey: string
  baseUrl?: string
  model: string
  system: string
  prompt: string
  jsonMode: boolean
  temperature: number
  maxTokens: number
}): Promise<{ text: string; usage?: AiOutput["usage"] }> {
  const base = normalizeBaseUrl(params.baseUrl, "https://api.openai.com/v1")
  const messages: Array<{ role: string; content: string }> = []
  if (params.system) messages.push({ role: "system", content: params.system })
  messages.push({ role: "user", content: params.prompt })

  const response = await params.fetch(`${base}/chat/completions`, {
    method: "POST",
    headers: {
      authorization: `Bearer ${params.apiKey}`,
      "content-type": "application/json",
    },
    body: JSON.stringify({
      model: params.model,
      messages,
      temperature: params.temperature,
      max_tokens: params.maxTokens,
      ...(params.jsonMode && { response_format: { type: "json_object" } }),
    }),
    signal: params.signal,
  })

  const payload: unknown = await response.json().catch(() => null)
  if (!response.ok) {
    const errObj =
      isRecord(payload) && isRecord(payload.error) ? payload.error : null
    const message =
      errObj && typeof errObj.message === "string"
        ? errObj.message
        : `OpenAI request failed with status ${response.status}`
    throw new ActionError(message)
  }

  const choices =
    isRecord(payload) && Array.isArray(payload.choices) ? payload.choices : []
  const first = choices[0]
  const message =
    isRecord(first) && isRecord(first.message) ? first.message : null
  const text =
    message && typeof message.content === "string" ? message.content : ""
  if (!text) {
    throw new ActionError("Model returned an empty response")
  }

  const rawUsage =
    isRecord(payload) && isRecord(payload.usage) ? payload.usage : null
  return {
    text,
    usage: rawUsage
      ? {
          inputTokens:
            typeof rawUsage.prompt_tokens === "number"
              ? rawUsage.prompt_tokens
              : undefined,
          outputTokens:
            typeof rawUsage.completion_tokens === "number"
              ? rawUsage.completion_tokens
              : undefined,
        }
      : undefined,
  }
}

async function callGemini(params: {
  fetch: typeof fetch
  signal?: AbortSignal
  apiKey: string
  baseUrl?: string
  model: string
  system: string
  prompt: string
  jsonMode: boolean
  temperature: number
  maxTokens: number
}): Promise<{ text: string; usage?: AiOutput["usage"] }> {
  const base = normalizeBaseUrl(
    params.baseUrl,
    "https://generativelanguage.googleapis.com"
  )
  const url = `${base}/v1beta/models/${encodeURIComponent(params.model)}:generateContent`

  const response = await params.fetch(url, {
    method: "POST",
    headers: {
      "x-goog-api-key": params.apiKey,
      "content-type": "application/json",
    },
    body: JSON.stringify({
      ...(params.system && {
        systemInstruction: { parts: [{ text: params.system }] },
      }),
      contents: [{ role: "user", parts: [{ text: params.prompt }] }],
      generationConfig: {
        temperature: params.temperature,
        maxOutputTokens: params.maxTokens,
        ...(params.jsonMode && { responseMimeType: "application/json" }),
      },
    }),
    signal: params.signal,
  })

  const payload: unknown = await response.json().catch(() => null)
  if (!response.ok) {
    const errObj =
      isRecord(payload) && isRecord(payload.error) ? payload.error : null
    const message =
      errObj && typeof errObj.message === "string"
        ? errObj.message
        : `Gemini request failed with status ${response.status}`
    throw new ActionError(message)
  }

  const candidates =
    isRecord(payload) && Array.isArray(payload.candidates)
      ? payload.candidates
      : []
  const first = candidates[0]
  const content =
    isRecord(first) && isRecord(first.content) ? first.content : null
  const parts = content && Array.isArray(content.parts) ? content.parts : []
  const text = parts
    .filter(
      (part): part is Record<string, unknown> =>
        isRecord(part) && part.thought !== true
    )
    .map((part) => (typeof part.text === "string" ? part.text : ""))
    .join("")

  if (!text) {
    throw new ActionError("Gemini returned an empty response")
  }

  const rawUsage =
    isRecord(payload) && isRecord(payload.usageMetadata)
      ? payload.usageMetadata
      : null

  return {
    text,
    usage: rawUsage
      ? {
          inputTokens:
            typeof rawUsage.promptTokenCount === "number"
              ? rawUsage.promptTokenCount
              : undefined,
          outputTokens:
            typeof rawUsage.candidatesTokenCount === "number"
              ? rawUsage.candidatesTokenCount
              : undefined,
        }
      : undefined,
  }
}

async function callAnthropic(params: {
  fetch: typeof fetch
  signal?: AbortSignal
  apiKey: string
  baseUrl?: string
  model: string
  system: string
  prompt: string
  temperature: number
  maxTokens: number
}): Promise<{ text: string; usage?: AiOutput["usage"] }> {
  const base = normalizeBaseUrl(params.baseUrl, "https://api.anthropic.com")

  const response = await params.fetch(`${base}/v1/messages`, {
    method: "POST",
    headers: {
      "x-api-key": params.apiKey,
      "anthropic-version": "2023-06-01",
      "content-type": "application/json",
    },
    body: JSON.stringify({
      model: params.model,
      max_tokens: params.maxTokens,
      temperature: Math.min(params.temperature, 1),
      ...(params.system && { system: params.system }),
      messages: [{ role: "user", content: params.prompt }],
    }),
    signal: params.signal,
  })

  const payload: unknown = await response.json().catch(() => null)
  if (!response.ok) {
    const errObj =
      isRecord(payload) && isRecord(payload.error) ? payload.error : null
    const message =
      errObj && typeof errObj.message === "string"
        ? errObj.message
        : `Anthropic request failed with status ${response.status}`
    throw new ActionError(message)
  }

  const blocks =
    isRecord(payload) && Array.isArray(payload.content) ? payload.content : []
  const text = blocks
    .filter(isRecord)
    .map((block) =>
      block.type === "text" && typeof block.text === "string" ? block.text : ""
    )
    .join("")

  if (!text) {
    throw new ActionError("Anthropic returned an empty response")
  }

  const rawUsage =
    isRecord(payload) && isRecord(payload.usage) ? payload.usage : null
  return {
    text,
    usage: rawUsage
      ? {
          inputTokens:
            typeof rawUsage.input_tokens === "number"
              ? rawUsage.input_tokens
              : undefined,
          outputTokens:
            typeof rawUsage.output_tokens === "number"
              ? rawUsage.output_tokens
              : undefined,
        }
      : undefined,
  }
}

export async function aiGenerate(
  input: ActionInput,
  context: ExecutionContext
): Promise<AiOutput> {
  const apiKey = context.credentials.apiKey
  const vendor = context.credentials.vendor || "openai"
  const baseUrl = context.credentials.baseUrl

  if (!apiKey) {
    throw new ActionError(
      "AI API key is not configured. Select a valid AI credential."
    )
  }

  const model = readString(input, "model")?.trim()
  if (!model) {
    throw new ActionError("Model is required")
  }

  const prompt = readString(input, "prompt")?.trim()
  if (!prompt) {
    throw new ActionError("Prompt is required")
  }

  const systemPrompt = readString(input, "systemPrompt")
  const outputFormat =
    readString(input, "outputFormat") === "json" ? "json" : "text"
  const jsonSchema = readString(input, "jsonSchema")
  const temperature = Math.min(
    Math.max(readNumber(input, "temperature") ?? 0.7, 0),
    2
  )
  const maxTokens = Math.min(
    Math.max(Math.trunc(readNumber(input, "maxTokens") ?? 1024), 1),
    8192
  )

  const system = buildSystemInstruction(
    systemPrompt,
    outputFormat === "json",
    jsonSchema
  )
  const doFetch = context.fetch ?? fetch

  let result: { text: string; usage?: AiOutput["usage"] }
  if (vendor === "gemini") {
    result = await callGemini({
      fetch: doFetch,
      signal: context.signal,
      apiKey,
      baseUrl,
      model,
      system,
      prompt,
      jsonMode: outputFormat === "json",
      temperature,
      maxTokens,
    })
  } else if (vendor === "anthropic") {
    result = await callAnthropic({
      fetch: doFetch,
      signal: context.signal,
      apiKey,
      baseUrl,
      model,
      system,
      prompt,
      temperature,
      maxTokens,
    })
  } else if (vendor === "openai") {
    result = await callOpenAi({
      fetch: doFetch,
      signal: context.signal,
      apiKey,
      baseUrl,
      model,
      system,
      prompt,
      jsonMode: outputFormat === "json",
      temperature,
      maxTokens,
    })
  } else {
    throw new ActionError(`Unsupported AI vendor: ${vendor}`)
  }

  if (outputFormat === "json") {
    const cleaned = stripJsonFence(result.text)
    try {
      const data: unknown = JSON.parse(cleaned)
      return {
        text: cleaned,
        data,
        model,
        ...(result.usage && { usage: result.usage }),
      }
    } catch {
      throw new ActionError("Model did not return valid JSON", {
        text: result.text,
        model,
      })
    }
  }

  return {
    text: result.text,
    model,
    ...(result.usage && { usage: result.usage }),
  }
}

export const aiGenerateConfig: ActionConfigField[] = [
  {
    name: "model",
    label: "Model",
    type: "text",
    required: true,
    placeholder: "gpt-4o-mini, gemini-2.5-flash, or claude-sonnet-4-5",
    description: "Model ID supported by your selected AI credential.",
  },
  {
    name: "systemPrompt",
    label: "System prompt",
    type: "textarea",
    placeholder: "Optional instructions for tone, role, or rules",
  },
  {
    name: "prompt",
    label: "Prompt",
    type: "textarea",
    required: true,
    placeholder: "Summarize this order: {{Webhook.body}}",
  },
  {
    name: "outputFormat",
    label: "Output format",
    type: "select",
    required: true,
    default: "text",
    options: [
      { label: "Plain text", value: "text" },
      { label: "Structured JSON", value: "json" },
    ],
  },
  {
    name: "jsonSchema",
    label: "Expected JSON shape",
    type: "json",
    default: "{}",
    description:
      "Optional example or schema guiding the JSON structure returned in {{Step.data}}.",
    showWhen: { field: "outputFormat", values: ["json"] },
  },
  {
    name: "temperature",
    label: "Temperature",
    type: "number",
    default: "0.7",
    min: 0,
    max: 2,
  },
  {
    name: "maxTokens",
    label: "Max tokens",
    type: "number",
    default: "1024",
    min: 1,
    max: 8192,
  },
]
