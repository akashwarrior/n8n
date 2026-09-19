import { prisma } from "@n8n/db";
import { cookies, headers } from "next/headers";
import { notFound } from "next/navigation";
import { WorkflowHeader } from "@/components/workflow/workflow-header";
import { WorkflowSidebarPanel } from "@/components/workflow/workflow-sidebar-panel";
import type { WorkflowEdge, WorkflowNode } from "@/store/workflow-store";
import { WorkflowWrapper } from "@/components/workflow/workflow-wrapper";
import { Provider } from "jotai";

type WorkflowPageProps = {
  params: Promise<{ workflowId: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
};

export default async function WorkflowPage({
  params,
  searchParams,
}: WorkflowPageProps) {
  const { workflowId } = await params;

  const [cookiesList, headersList, { tab = "editor" }, workflow] =
    await Promise.all([
      cookies(),
      headers(),
      searchParams,
      prisma.workflows.findUnique({
        where: {
          id: workflowId,
        },
        include: {
          project: {
            select: {
              id: true,
              name: true,
              userId: true,
            },
          },
        },
      }),
    ]);

  const sidebarWidth = parseFloat(
    cookiesList.get("sidebar-width")?.value || "25",
  );

  const userId = headersList.get("x-user-id") as string;

  if (!workflow || workflow.project.userId !== userId) {
    notFound();
  }

  const nodes = (workflow.nodes as unknown as WorkflowNode[]) || [];
  const edges = (workflow.edges as unknown as WorkflowEdge[]) || [];

  return (
    <Provider>
      <div className="relative h-full w-full overflow-hidden flex flex-col">
        <WorkflowHeader workflow={workflow} />

        <div className="relative w-full h-full">
          <WorkflowWrapper
            initialNodes={nodes.map((node) => ({
              ...node,
              selected: false,
              status: "idle",
            }))}
            initialEdges={edges}
            workflowId={workflowId}
            projectId={workflow.project.id}
            showExecutionTab={tab === "executions"}
          />

          <WorkflowSidebarPanel defaultPanelWidth={sidebarWidth} />
        </div>
      </div>
    </Provider>
  );
}
