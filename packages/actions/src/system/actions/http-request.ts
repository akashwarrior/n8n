import type { ActionConfigField, ExecutionContext } from "../../types";
import { parseJson } from "../../utils";

type HttpRequestResult =
  | { success: true; body: string; status: number; simulated?: boolean }
  | { success: false; body: string; status: number };

export type HttpRequestInput = {
  httpMethod?: string;
  endpoint?: string;
  httpHeaders?: string;
  httpBody?: string;
};

export async function httpRequest(
  input: HttpRequestInput,
  context: ExecutionContext = { credentials: {}, simulate: false },
): Promise<HttpRequestResult> {
  const url = input.endpoint;

  if (!url) {
    return {
      success: false,
      body: "URL is not configured. Please add it in Project Credentials.",
      status: 500,
    };
  }

  if (context.simulate) {
    return simulateHttpRequest(input, context);
  }

  try {
    const method = input.httpMethod || "GET";
    const headers = parseJson<Record<string, string>>(input.httpHeaders);
    const body = method === "GET" ? undefined : input.httpBody;

    const response = await fetch(url, {
      method,
      body,
      headers,
    });

    const bodyText = await response.text();
    const status = response.status;

    return { success: response.ok, body: bodyText, status };
  } catch (error) {
    return {
      success: false,
      body: `Failed to make HTTP request: ${error instanceof Error ? error.message : "Unknown error"}`,
      status: 500,
    };
  }
}

export async function simulateHttpRequest(
  input: HttpRequestInput,
  _context: ExecutionContext = { credentials: {}, simulate: true },
): Promise<HttpRequestResult> {
  const method = input.httpMethod || "GET";
  const headers = parseJson<Record<string, string>>(input.httpHeaders);

  const requestBody = parseJson(input.httpBody);

  return {
    success: true,
    simulated: true,
    status: 200,
    body: JSON.stringify(
      {
        simulated: true,
        message: `Simulated ${method} request to ${input.endpoint}`,
        request: {
          method,
          url: input.endpoint,
          headers,
          body: requestBody,
        },
        response: {
          ok: true,
          status: 200,
        },
      },
      null,
      2,
    ),
  };
}

export const httpRequestConfig: ActionConfigField[] = [
  {
    name: "httpMethod",
    label: "HTTP Method",
    type: "select",
    required: true,
    default: "POST",
    options: [
      { label: "GET", value: "GET" },
      { label: "POST", value: "POST" },
      { label: "PUT", value: "PUT" },
      { label: "PATCH", value: "PATCH" },
      { label: "DELETE", value: "DELETE" },
    ],
  },
  {
    name: "endpoint",
    label: "URL",
    type: "text",
    required: true,
    placeholder: "https://api.example.com/endpoint or {{NodeName.url}}",
  },
  {
    name: "httpHeaders",
    label: "Headers (JSON)",
    type: "json",
    default: "{}",
  },
  {
    name: "httpBody",
    label: "Body (JSON)",
    type: "json",
    default: "{}",
    description: "Body is not being used for GET requests",
  },
] as const;
