import { cache } from "react"
import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { prisma } from "@n8n/db"
import { parseExecutionId } from "@/lib/executions"
import { requireUser } from "@/lib/session"
import { workflowGraphSchema } from "@/lib/validation"
import { WorkflowEditor } from "@/components/editor/workflow-editor"

type WorkflowPageProps = {
  params: Promise<{ workflowId: string }>
  searchParams: Promise<{ tab?: string | string[]; run?: string | string[] }>
}

const getWorkflow = cache(async (workflowId: string) => {
  const user = await requireUser()
  return prisma.workflow.findFirst({
    where: { id: workflowId, project: { userId: user.id } },
    include: { project: { select: { id: true, name: true } } },
  })
})

export async function generateMetadata({
  params,
}: {
  params: Promise<{ workflowId: string }>
}): Promise<Metadata> {
  const { workflowId } = await params
  const workflow = await getWorkflow(workflowId)
  return { title: workflow?.name ?? "Workflow" }
}

export default async function WorkflowPage({
  params,
  searchParams,
}: WorkflowPageProps) {
  const [{ workflowId }, { tab, run }] = await Promise.all([
    params,
    searchParams,
  ])

  const workflow = await getWorkflow(workflowId)
  if (!workflow) notFound()

  const { nodes, edges } = workflowGraphSchema.parse(workflow)
  const initialRunId = parseExecutionId(run) ?? undefined

  return (
    <WorkflowEditor
      workflow={{
        id: workflow.id,
        name: workflow.name,
        isActive: workflow.isActive,
        starred: workflow.starred,
        project: workflow.project,
      }}
      initialNodes={nodes.map((node) => ({ ...node, type: "action" }))}
      initialEdges={edges.map((edge) => ({ ...edge, type: "edge" }))}
      initialTab={tab === "runs" || initialRunId ? "runs" : "editor"}
      initialRunId={initialRunId}
      aiEnabled={Boolean(process.env.GOOGLE_GENERATIVE_AI_API_KEY)}
    />
  )
}
