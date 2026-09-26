import type { ProviderType } from "./types";

export function parseJson<T = Record<string, unknown>>(value: unknown): T {
  if (typeof value !== "string" || value.trim() === "") {
    return {} as T;
  }
  try {
    return JSON.parse(value) as T;
  } catch {
    return {} as T;
  }
}

export function isRecord(
  value: unknown,
): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function randomId(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 12)}`;
}

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function mapCredentials(
  type: ProviderType,
  config: Record<string, unknown>,
): Record<string, string> {
  switch (type) {
    case "resend": {
      const creds: Record<string, string> = {};
      if (config.apiKey) {
        creds.RESEND_API_KEY = String(config.apiKey);
      }
      if (config.fromEmail) {
        creds.RESEND_FROM_EMAIL = String(config.fromEmail);
      }
      return creds;
    }
    default:
      return {};
  }
}
