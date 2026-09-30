import type {
  Projects,
  WorkflowExecutions,
  Workflows as PrismaWorkflows,
  Prisma,
} from "@n8n/db";
import type { ProviderType } from "@n8n/actions/types";
import type { WorkflowEdge, WorkflowNode } from "@/lib/workflow-types";

class ApiError extends Error {
  public status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function apiCall<T>(endpoint: string, options?: RequestInit): Promise<T> {
  const response = await fetch(endpoint, {
    ...options,
    headers: {
      ...(options?.body && { "Content-Type": "application/json" }),
      ...options?.headers,
    },
  });

  if (!response.ok) {
    const error = (await response.json().catch(() => null)) as {
      error?: string;
      message?: string;
    } | null;
    throw new ApiError(
      response.status,
      error?.error || error?.message || "Request failed",
    );
  }

  return await response.json();
}

export interface Workflows extends Omit<PrismaWorkflows, "nodes" | "edges"> {
  nodes: WorkflowNode[];
  edges: WorkflowEdge[];
}

interface WorkflowCreateType extends Omit<
  Prisma.WorkflowsCreateInput,
  "project" | "nodes" | "edges"
> {
  name: string;
  nodes: WorkflowNode[];
  edges: WorkflowEdge[];
}

export type WorkflowUpdateInput = Partial<Workflows> & { id: string };
export type WorkflowCreateInput = WorkflowCreateType & { projectId: string };

const workflow = {
  update: (data: WorkflowUpdateInput) =>
    apiCall<Workflows>(`/api/workflows/${data.id}`, {
      method: "PATCH",
      body: JSON.stringify(data),
    }),

  delete: (data: { id: string }) =>
    apiCall<Workflows>(`/api/workflows/${data.id}`, {
      method: "DELETE",
    }),

  create: (data: WorkflowCreateInput) =>
    apiCall<Workflows>("/api/workflows", {
      method: "POST",
      body: JSON.stringify(data),
    }),
};

export type projectCreateInput = Omit<Prisma.ProjectsCreateInput, "user">;
export type projectUpdateInput = Prisma.ProjectsUpdateInput & { id: string };

const project = {
  create: (data: projectCreateInput) =>
    apiCall<Projects>("/api/projects", {
      method: "POST",
      body: JSON.stringify(data),
    }),
  update: (data: projectUpdateInput) =>
    apiCall<Projects>(`/api/projects/${data.id}`, {
      method: "PATCH",
      body: JSON.stringify(data),
    }),
  delete: (data: { projectId: string }) =>
    apiCall<Projects>(`/api/projects/${data.projectId}`, {
      method: "DELETE",
    }),
};

export interface Credentials
  extends Omit<Prisma.CredentialsModel, "config" | "type"> {
  type: ProviderType;
  config?: Record<string, string>;
}

export type credentialsCreateInput = Omit<
  Credentials,
  "id" | "createdAt" | "updatedAt" | "config"
> & {
  config: Record<string, string>;
};
export type credentialsUpdateInput = Partial<
  Omit<Credentials, "config">
> & {
  id: string;
  config?: Record<string, string>;
};

const credential = {
  create: (data: credentialsCreateInput) =>
    apiCall<Credentials>("/api/credentials", {
      method: "POST",
      body: JSON.stringify(data),
    }),
  update: (data: credentialsUpdateInput) =>
    apiCall<Credentials>(`/api/credentials/${data.id}`, {
      method: "PUT",
      body: JSON.stringify(data),
    }),
  delete: (data: { credentialId: string }) =>
    apiCall<Credentials>(`/api/credentials/${data.credentialId}`, {
      method: "DELETE",
    }),

  getAll: (data: { projectId: string; type?: ProviderType }) => {
    const searchParams = new URLSearchParams({ projectId: data.projectId });
    if (data.type) {
      searchParams.set("type", data.type);
    }

    return apiCall<Credentials[]>(`/api/credentials?${searchParams}`, {
      method: "GET",
    });
  },
};

type executionInput = {
  workflowId: string;
  projectId: string;
  triggerNodeId: string;
};

const execution = {
  execute: (data: executionInput) =>
    apiCall<WorkflowExecutions>(`/api/executions`, {
      method: "POST",
      body: JSON.stringify(data),
    }),

  delete: (data: { executionId: number }) =>
    apiCall<WorkflowExecutions>(`/api/executions/${data.executionId}`, {
      method: "DELETE",
    }),
};

export const api = {
  workflow,
  project,
  credential,
  execution,
};