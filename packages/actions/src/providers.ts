import { ACTION_IDS, PROVIDER_IDS, type Provider } from "./types"
import { aiGenerate, aiGenerateConfig } from "./actions/ai-generate"
import {
  condition,
  conditionConfig,
  conditionOutputHandles,
} from "./actions/condition"
import { delay, delayConfig } from "./actions/delay"
import { httpRequest, httpRequestConfig } from "./actions/http-request"
import { loopConfig, loopOutputHandles, runLoop } from "./actions/loop"
import { respondWebhook, respondWebhookConfig } from "./actions/respond-webhook"
import { runScheduleTrigger, scheduleConfig } from "./actions/schedule"
import { sendEmail, sendEmailConfig } from "./actions/send-email"
import {
  getSwitchOutputHandles,
  runSwitch,
  switchConfig,
} from "./actions/switch"
import { transform, transformConfig } from "./actions/transform"
import { runWebhookTrigger, webhookConfig } from "./actions/webhook"

export const triggerProvider: Provider = {
  id: PROVIDER_IDS.TRIGGER,
  label: "Triggers",
  description: "Workflow triggers",
  credentialFields: [],
  actions: [
    {
      id: ACTION_IDS.MANUAL,
      label: "Manual trigger",
      description: "Starts when you press Run in the editor",
      run: async () => ({
        event: "manual",
        triggeredAt: new Date().toISOString(),
      }),
      config: [],
    },
    {
      id: ACTION_IDS.SCHEDULE,
      label: "Schedule",
      description: "Runs on an interval, daily, weekly, or cron schedule",
      run: runScheduleTrigger,
      config: scheduleConfig,
    },
    {
      id: ACTION_IDS.WEBHOOK,
      label: "Webhook",
      description: "Starts when an HTTP request reaches its URL",
      run: runWebhookTrigger,
      config: webhookConfig,
      credential: {
        provider: PROVIDER_IDS.WEBHOOK,
        required: false,
        label: "Webhook authentication",
        description:
          "Optional encrypted secret or HMAC signature check for incoming requests.",
      },
    },
  ],
}

export const systemProvider: Provider = {
  id: PROVIDER_IDS.SYSTEM,
  label: "Core",
  description: "Built-in steps",
  credentialFields: [],
  actions: [
    {
      id: ACTION_IDS.HTTP_REQUEST,
      label: "HTTP request",
      description: "Call any URL and use the response",
      run: httpRequest,
      config: httpRequestConfig,
      credential: {
        provider: PROVIDER_IDS.HTTP,
        required: false,
        label: "Authentication",
        description:
          "Optional encrypted credential added to request headers at runtime.",
      },
    },
    {
      id: ACTION_IDS.CONDITION,
      label: "Condition",
      description: "Branch into True and False paths based on rules",
      run: condition,
      config: conditionConfig,
      getOutputHandles: () => conditionOutputHandles,
    },
    {
      id: ACTION_IDS.SWITCH,
      label: "Switch",
      description: "Route to one of several branches by matching a value",
      run: runSwitch,
      config: switchConfig,
      getOutputHandles: getSwitchOutputHandles,
    },
    {
      id: ACTION_IDS.TRANSFORM,
      label: "Transform",
      description: "Set, reshape, or build structured JSON fields",
      run: transform,
      config: transformConfig,
    },
    {
      id: ACTION_IDS.LOOP,
      label: "Loop",
      description: "Run downstream steps once for every item in an array",
      run: runLoop,
      config: loopConfig,
      getOutputHandles: () => loopOutputHandles,
    },
    {
      id: ACTION_IDS.DELAY,
      label: "Delay",
      description: "Wait for a set duration before continuing",
      run: delay,
      config: delayConfig,
    },
    {
      id: ACTION_IDS.RESPOND_WEBHOOK,
      label: "Respond to Webhook",
      description: "Send a custom HTTP status, headers, and body to the caller",
      run: respondWebhook,
      config: respondWebhookConfig,
    },
  ],
}

export const aiProvider: Provider = {
  id: PROVIDER_IDS.AI,
  label: "AI",
  description: "Generate text or structured JSON with an LLM",
  credentialFields: [
    {
      name: "vendor",
      label: "Provider",
      type: "select",
      required: true,
      default: "openai",
      options: [
        { label: "OpenAI", value: "openai" },
        { label: "Google Gemini", value: "gemini" },
        { label: "Anthropic", value: "anthropic" },
      ],
    },
    {
      name: "apiKey",
      label: "API key",
      type: "text",
      secret: true,
      required: true,
      placeholder: "sk-… / AIza… / sk-ant-…",
      helpText: "Stored encrypted and sent only when an AI step runs.",
    },
    {
      name: "baseUrl",
      label: "Base URL",
      type: "text",
      required: false,
      placeholder: "Optional, e.g. https://api.openai.com/v1",
      helpText: "Override for custom gateways or OpenAI-compatible endpoints.",
    },
  ],
  actions: [
    {
      id: ACTION_IDS.AI_GENERATE,
      label: "AI prompt",
      description: "Summarize, classify, or extract JSON with an AI model",
      run: aiGenerate,
      config: aiGenerateConfig,
      credential: { provider: PROVIDER_IDS.AI, required: true },
    },
  ],
}

export const resendProvider: Provider = {
  id: PROVIDER_IDS.RESEND,
  label: "Resend",
  description: "Send transactional emails",
  credentialFields: [
    {
      name: "apiKey",
      label: "API key",
      type: "text",
      secret: true,
      required: true,
      placeholder: "re_...",
      helpText: "Get your API key from ",
      helpLink: {
        text: "resend.com/api-keys",
        url: "https://resend.com/api-keys",
      },
    },
    {
      name: "fromEmail",
      label: "Default sender",
      type: "text",
      required: true,
      placeholder: "Your Name <noreply@yourdomain.com>",
      helpText: "The email address that will appear as the sender.",
    },
  ],
  actions: [
    {
      id: ACTION_IDS.SEND_EMAIL,
      label: "Send email",
      description: "Send a plain-text or HTML email with Resend",
      run: sendEmail,
      config: sendEmailConfig,
      credential: { provider: PROVIDER_IDS.RESEND, required: true },
    },
  ],
}

export const httpAuthProvider: Provider = {
  id: PROVIDER_IDS.HTTP,
  label: "HTTP Auth",
  description: "Encrypted authentication headers for HTTP request steps",
  credentialFields: [
    {
      name: "authType",
      label: "Auth type",
      type: "select",
      required: true,
      default: "bearer",
      options: [
        { label: "Bearer token", value: "bearer" },
        { label: "API key header", value: "header" },
        { label: "Basic auth", value: "basic" },
      ],
    },
    {
      name: "headerName",
      label: "Header name",
      type: "text",
      required: true,
      default: "X-API-Key",
      placeholder: "X-API-Key",
      showWhen: { field: "authType", values: ["header"] },
    },
    {
      name: "token",
      label: "Token / API key",
      type: "text",
      secret: true,
      required: true,
      placeholder: "Secret value",
      showWhen: { field: "authType", values: ["bearer", "header"] },
    },
    {
      name: "username",
      label: "Username",
      type: "text",
      required: true,
      placeholder: "Username",
      showWhen: { field: "authType", values: ["basic"] },
    },
    {
      name: "password",
      label: "Password",
      type: "text",
      secret: true,
      required: true,
      placeholder: "Password",
      showWhen: { field: "authType", values: ["basic"] },
    },
  ],
  actions: [],
}

export const webhookAuthProvider: Provider = {
  id: PROVIDER_IDS.WEBHOOK,
  label: "Webhook Auth",
  description: "Verify incoming webhook requests with a shared secret or HMAC",
  credentialFields: [
    {
      name: "authType",
      label: "Verification method",
      type: "select",
      required: true,
      default: "header",
      options: [
        { label: "Secret header", value: "header" },
        { label: "Bearer token", value: "bearer" },
        { label: "HMAC-SHA256 signature", value: "hmac-sha256" },
      ],
    },
    {
      name: "headerName",
      label: "Header name",
      type: "text",
      required: true,
      default: "X-Webhook-Secret",
      placeholder: "X-Webhook-Secret or X-Signature-256",
      helpText: "HTTP header carrying the secret or hex HMAC-SHA256 signature.",
      showWhen: { field: "authType", values: ["header", "hmac-sha256"] },
    },
    {
      name: "secret",
      label: "Shared secret",
      type: "text",
      secret: true,
      required: true,
      placeholder: "whsec_…",
      helpText: "Compared in constant time against every incoming request.",
    },
  ],
  actions: [],
}
