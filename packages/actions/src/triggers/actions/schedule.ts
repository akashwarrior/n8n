import type { ActionConfigField } from "../../types";

export function buildSchedulePayload(
  config: Record<string, unknown> = {},
): Record<string, unknown> {
  const now = new Date();
  return {
    timestamp: now.toISOString(),
    dayOfWeek: now.getDay(),
    dayOfMonth: now.getDate(),
    hours: config.scheduleHours ?? now.getHours(),
    minutes: config.scheduleMinutes ?? now.getMinutes(),
    seconds: config.scheduleSeconds ?? now.getSeconds(),
    timezone:
      config.scheduleTimezone ??
      Intl.DateTimeFormat().resolvedOptions().timeZone,
  };
}

export function buildScheduleEvent(config: Record<string, unknown> = {}) {
  return {
    event: "schedule",
    schedule: {
      hours: config.scheduleHours ?? "0",
      minutes: config.scheduleMinutes ?? "0",
      seconds: config.scheduleSeconds ?? "0",
      timezone: config.scheduleTimezone ?? "UTC",
    },
    ...buildSchedulePayload(config),
  };
}

export const scheduleConfig: ActionConfigField[] = [
  {
    name: "scheduleHours",
    label: "Hours (0-23)",
    type: "number",
    placeholder: "0",
    required: true,
    default: "0",
  },
  {
    name: "scheduleMinutes",
    label: "Minutes (0-59)",
    type: "number",
    placeholder: "0",
    required: true,
    default: "0",
  },
  {
    name: "scheduleSeconds",
    label: "Seconds (0-59)",
    type: "number",
    placeholder: "0",
    required: true,
    default: "0",
  },
  {
    name: "scheduleTimezone",
    label: "Timezone",
    type: "timezone",
    required: true,
    default: "UTC",
  },
] as const;
