import { mutate } from "swr"
import type { Page } from "./pagination"
import type { Execution, Project, Workflow as PrismaWorkflow } from "@n8n/db"
import type { ProviderId } from "@n8n/actions"
import type { WorkflowEdge, WorkflowNode } from "@/lib/workflow"
export type WorkflowStep = { provider?: string; actionId?: string }

class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string
  ) {
    super(message)
    this.name = "ApiError"
  }
}

async function apiCall<T>(endpoint: string, options?: RequestInit): Promise<T> {
  const response = await fetch(endpoint, {
    ...options,
    headers: {
      ...(options?.body && { "Content-Type": "application/json" }),
      ...options?.headers,
    },
  })

  if (!response.ok) {
    const error = (await response.json().catch(() => null)) as {
      error?: string
      message?: string
    } | null
    throw new ApiError(
      response.status,
      error?.error || error?.message || "Request failed"
    )
  }

  if (response.status === 204) return undefined as T
  return (await response.json()) as T
}

export interface WorkflowItem extends Omit<PrismaWorkflow, "nodes" | "edges"> {
  steps?: WorkflowStep[]
  project?: { id: string; name: string }
  lastExecution?: Pick<Execution, "id" | "status" | "startedAt"> | null
}

export interface CredentialItem {
  id: string
  name: string
  provider: ProviderId
  projectId: string
  createdAt: Date | string
  updatedAt: Date | string
  project?: { id: string; name: string }
}

export type ExecutionItem = Execution & {
  project?: { name: string }
  workflow?: { name: string }
}

export type AnalyticsData = {
  stats: {
    total: number
    successCount: number
    errorCount: number
    activeCount: number
    skippedCount: number
    avgDurationMs: number
    successRate: number
    activeWorkflows: number
    totalWorkflows: number
  }
  dailyData: Array<{
    date: string
    success: number
    error: number
    other: number
  }>
  topWorkflows: Array<{
    id: string
    name: string
    total: number
    success: number
    successRate: number
  }>
}

const send = (method: string, body?: unknown): RequestInit => ({
  method,
  ...(body !== undefined && { body: JSON.stringify(body) }),
})

type GraphInput = { nodes: WorkflowNode[]; edges: WorkflowEdge[] }

export const api = {
  projects: {
    create: (data: { name: string }) =>
      apiCall<Project>("/api/projects", send("POST", data)),
    update: (id: string, data: { name: string }) =>
      apiCall<Project>(`/api/projects/${id}`, send("PATCH", data)),
    delete: (id: string) =>
      apiCall<void>(`/api/projects/${id}`, send("DELETE")),
  },
  workflows: {
    create: (data: GraphInput & { name: string; projectId: string }) =>
      apiCall<PrismaWorkflow>("/api/workflows", send("POST", data)),
    update: (
      id: string,
      data: Partial<GraphInput> & {
        name?: string
        isActive?: boolean
        starred?: boolean
      }
    ) => apiCall<PrismaWorkflow>(`/api/workflows/${id}`, send("PATCH", data)),
    delete: (id: string) =>
      apiCall<void>(`/api/workflows/${id}`, send("DELETE")),
  },
  credentials: {
    create: (data: {
      name: string
      provider: ProviderId
      projectId: string
      config: Record<string, string>
    }) => apiCall<CredentialItem>("/api/credentials", send("POST", data)),
    update: (
      id: string,
      data: { name?: string; config?: Record<string, string> }
    ) => apiCall<CredentialItem>(`/api/credentials/${id}`, send("PATCH", data)),
    delete: (id: string) =>
      apiCall<void>(`/api/credentials/${id}`, send("DELETE")),
  },
  executions: {
    create: (data: { workflowId: string }) =>
      apiCall<Execution>("/api/executions", send("POST", data)),
    delete: (id: number) =>
      apiCall<void>(`/api/executions/${id}`, send("DELETE")),
  },
}

export function fetcher<T>(url: string): Promise<T> {
  return apiCall<T>(url)
}

// Project and credential pickers need the complete list, including older items.
export async function fetchAllPages<T>(url: string): Promise<T[]> {
  const items: T[] = []
  const [endpoint, query] = url.split("?")
  const params = new URLSearchParams(query)
  params.set("limit", "100")
  while (true) {
    params.set("offset", String(items.length))
    const page = await fetcher<Page<T>>(`${endpoint}?${params}`)
    items.push(...page.items)
    if (!page.hasMore || !page.items.length) return items
  }
}

export function revalidateApi(...prefixes: string[]) {
  return mutate(
    (key) =>
      typeof key === "string" &&
      prefixes.some((prefix) => key.startsWith(prefix))
  )
}

export const credentialsKey = (projectId: string) =>
  `/api/credentials?projectId=${encodeURIComponent(projectId)}`

export const PROJECTS_KEY = "/api/projects?sort=name&order=asc"
export const ANALYTICS_KEY = "/api/analytics"
export const STARRED_WORKFLOWS_KEY =
  "/api/workflows?sort=name&order=asc&starred=true"
export const RECENT_WORKFLOWS_KEY =
  "/api/workflows?limit=5&sort=updatedAt&order=desc"
