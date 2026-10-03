import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@n8n/db";
import type { WorkflowNode } from "@n8n/actions/types";
import {
  createExecutionWithNodes,
  enqueueExecution,
} from "@/lib/execution-queue";

type WebhookContext = { params: Promise<{ workflowId: string }> };

const ALLOWED_METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE"];

export async function GET(req: NextRequest, context: WebhookContext) {
  return handleWebhook(req, context);
}

export async function POST(req: NextRequest, context: WebhookContext) {
  return handleWebhook(req, context);
}

export async function PUT(req: NextRequest, context: WebhookContext) {
  return handleWebhook(req, context);
}

export async function PATCH(req: NextRequest, context: WebhookContext) {
  return handleWebhook(req, context);
}

export async function DELETE(req: NextRequest, context: WebhookContext) {
  return handleWebhook(req, context);
}

async function handleWebhook(req: NextRequest, context: WebhookContext) {
  const { workflowId } = await context.params;
  const method = req.method;

  if (!ALLOWED_METHODS.includes(method)) {
    return NextResponse.json(
      { error: "Method not allowed" },
      { status: 405 },
    );
  }

  try {
    const workflow = await prisma.workflows.findUnique({
      where: { id: workflowId },
    });

    if (!workflow) {
      return NextResponse.json(
        { error: "Workflow not found" },
        { status: 404 },
      );
    }

    const nodes = (workflow.nodes as WorkflowNode[]) || [];

    const webhookNode = nodes.find(
      (node) =>
        node.data?.provider === "triggers" &&
        node.data.config?.actionId === "Webhook",
    );

    if (!webhookNode) {
      return NextResponse.json(
        { error: "Workflow has no webhook trigger" },
        { status: 400 },
      );
    }

    const config = webhookNode.data?.config || {};
    const configuredMethod = (config.httpMethod as string) || "POST";
    if (configuredMethod !== method) {
      return NextResponse.json(
        { error: `Expected ${configuredMethod} request, got ${method}` },
        { status: 405 },
      );
    }

    let payload: unknown = {};
    const contentType = req.headers.get("content-type") || "";

    if (method === "GET") {
      payload = Object.fromEntries(req.nextUrl.searchParams.entries());
    } else if (contentType.includes("application/json")) {
      payload = await req.json().catch(() => ({}));
    } else {
      payload = {
        body: await req.text().catch(() => ""),
      };
    }

    const execution = await createExecutionWithNodes({
      workflowId,
      projectId: workflow.projectId,
      nodes,
    });

    await enqueueExecution({
      executionId: execution.id,
      triggerNodeId: webhookNode.id,
      triggerPayload: JSON.stringify(payload),
    });

    return NextResponse.json(
      { status: "queued", executionId: execution.id },
      { status: 202 },
    );
  } catch (error) {
    console.error("Failed to handle webhook:", error);
    return NextResponse.json(
      { error: "Failed to handle webhook" },
      { status: 500 },
    );
  }
}