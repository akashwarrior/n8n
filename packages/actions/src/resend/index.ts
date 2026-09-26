import type { Provider } from "../types";
import { ACTION_IDS, PROVIDER_TYPES } from "../constants";
import {
  sendEmail,
  simulateSendEmail,
  sendEmailConfig,
} from "./actions/send-email";

export const resend: Provider = {
  type: PROVIDER_TYPES.RESEND,
  label: "Resend",
  description: "Send transactional emails",
  requiresCredential: true,

  formFields: [
    {
      id: "apiKey",
      label: "API Key",
      type: "text",
      placeholder: "re_...",
      configKey: "apiKey",
      helpText: "Get your API key from ",
      helpLink: {
        text: "resend.com/api-keys",
        url: "https://resend.com/api-keys",
      },
    },
    {
      id: "fromEmail",
      label: "Default Sender",
      type: "email",
      placeholder: "Your Name <noreply@yourdomain.com>",
      configKey: "fromEmail",
      helpText: "The email address that will appear as the sender",
    },
  ],

  actions: [
    {
      id: ACTION_IDS.SEND_EMAIL,
      label: "Send Email",
      description: "Send an email via Resend",
      run: sendEmail,
      simulate: simulateSendEmail,
      config: sendEmailConfig,
    },
  ],
};
