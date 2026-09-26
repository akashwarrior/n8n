import type { Provider } from "../types";
import { ACTION_IDS, PROVIDER_TYPES } from "../constants";
import { buildScheduleEvent, scheduleConfig } from "./actions/schedule";
import { buildWebhookPayload, webhookConfig } from "./actions/webhook";

export const triggers: Provider = {
  type: PROVIDER_TYPES.TRIGGERS,
  label: "Triggers",
  description: "Workflow triggers",
  requiresCredential: false,
  formFields: [],

  actions: [
    {
      id: ACTION_IDS.MANUAL,
      label: "Manual Trigger",
      description: "Trigger the workflow manually",
      run: async (input) => input.payload ?? {},
      config: [],
    },
    {
      id: ACTION_IDS.SCHEDULE,
      label: "Schedule Trigger",
      description: "Trigger the workflow on a schedule",
      run: async (input) => buildScheduleEvent(input),
      config: scheduleConfig,
    },
    {
      id: ACTION_IDS.WEBHOOK,
      label: "Webhook Trigger",
      description: "Trigger the workflow via HTTP request",
      run: async (input) => buildWebhookPayload(input, input.payload),
      config: webhookConfig,
    },
  ],
};
