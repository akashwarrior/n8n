export const PROVIDER_TYPES = {
  TRIGGERS: "triggers",
  SYSTEM: "system",
  RESEND: "resend",
} as const;

export const ACTION_IDS = {
  MANUAL: "Manual",
  SCHEDULE: "Schedule",
  WEBHOOK: "Webhook",
  HTTP_REQUEST: "http-request",
  CONDITION: "condition",
  SEND_EMAIL: "send-email",
} as const;

export type ProviderType = (typeof PROVIDER_TYPES)[keyof typeof PROVIDER_TYPES];