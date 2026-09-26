import { Resend } from "resend";
import type { ActionConfigField, ExecutionContext } from "../../types";
import { randomId } from "../../utils";

type SendEmailResult =
  | { success: true; id: string; simulated?: boolean }
  | { success: false; error: string };

export type SendEmailInput = {
  credentialId?: string;
  emailTo: string;
  emailSubject: string;
  emailBody: string;
};

export async function sendEmail(
  input: SendEmailInput,
  context: ExecutionContext = { credentials: {}, simulate: false },
): Promise<SendEmailResult> {
  const credentials = context.credentials;

  const apiKey = credentials.RESEND_API_KEY;
  const fromEmail = credentials.RESEND_FROM_EMAIL;

  if (!apiKey) {
    return {
      success: false,
      error:
        "RESEND_API_KEY is not configured. Please add it in Project Credentials.",
    };
  }

  if (!fromEmail) {
    return {
      success: false,
      error:
        "RESEND_FROM_EMAIL is not configured. Please add it in Project Credentials.",
    };
  }

  if (context.simulate) {
    return simulateSendEmail(input, context);
  }

  try {
    const resend = new Resend(apiKey);

    const result = await resend.emails.send({
      from: fromEmail,
      to: input.emailTo,
      subject: input.emailSubject,
      text: input.emailBody,
    });

    if (result.error) {
      return {
        success: false,
        error: result.error.message || "Failed to send email",
      };
    }

    return { success: true, id: result.data.id };
  } catch (error) {
    return {
      success: false,
      error: `Failed to send email`,
    };
  }
}

export async function simulateSendEmail(
  input: SendEmailInput,
  _context: ExecutionContext = { credentials: {}, simulate: true },
): Promise<SendEmailResult> {
  return {
    success: true,
    id: randomId("sim"),
    simulated: true,
  };
}

export const sendEmailConfig: ActionConfigField[] = [
  {
    name: "emailTo",
    label: "To (Email Address)",
    type: "text",
    required: true,
    placeholder: "user@example.com or {{NodeName.email}}",
  },
  {
    name: "emailSubject",
    label: "Subject",
    type: "text",
    required: true,
    placeholder: "Subject or {{NodeName.title}}",
  },
  {
    name: "emailBody",
    label: "Body",
    type: "textarea",
    required: true,
    placeholder: "Email content or {{NodeName.description}}",
  },
] as const;
