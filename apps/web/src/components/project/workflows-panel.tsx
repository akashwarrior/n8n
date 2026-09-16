"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { intlFormat, intlFormatDistance } from "date-fns";

import { toast } from "sonner";
import { api } from "@/lib/api-client";
import type { RenameState } from "@/components/rename-dialog";
import { Projects, Workflows } from "@n8n/db";
import { usePaginatedList } from "@/hooks/use-paginated-list";

import { ItemCard } from "./item-card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { ProjectWrapper } from "./project-wrapper";
import { IconBolt, IconBoltOff } from "@tabler/icons-react";
import Link from "next/link";

type WorkflowsPanelProps = {
  projectId: string | null;
};

export function WorkflowsPanel({ projectId }: WorkflowsPanelProps) {
  const router = useRouter();
  const [renameState, setRenameState] = useState<RenameState | null>(null);
  const {
    items: workflows,
    mutate,
    params,
    validating,
    setParams,
    hasMore,
    activePage,
    setActivePage,
  } = usePaginatedList<Workflows & { project: Pick<Projects, "name" | "id"> }>({
    endpoint: "/api/workflows",
    params: projectId ? { projectId } : undefined,
  });

  const handleOpen = (
    e: React.MouseEvent<HTMLDivElement>,
    workflowId: string,
  ) => {
    e.preventDefault();
    router.push(`/workflows/${workflowId}`);
  };

  const handleDelete = (
    e: React.MouseEvent<HTMLDivElement>,
    workflowId: string,
  ) => {
    e.preventDefault();
    toast.promise(
      api.workflow.delete({
        id: workflowId,
      }),
      {
        loading: "Deleting workflow...",
        success: () => {
          mutate(
            (prev) =>
              prev?.map((page) => page.filter((wf) => wf.id !== workflowId)),
            false,
          );
          return "Workflow deleted successfully!";
        },
        error: "Failed to delete workflow.",
      },
    );
  };

  const handleCheckedChange = async (workflowId: string, isActive: boolean) => {
    try {
      await api.workflow.update({
        id: workflowId,
        isActive,
      });
      mutate(
        (prev) =>
          prev?.map((page) =>
            page.map((wf) => (wf.id === workflowId ? { ...wf, isActive } : wf)),
          ),
        false,
      );
    } catch (error) {
      console.error("Failed to update workflow status", error);
      toast.error("Could not update workflow status");
    }
  };

  const handleRename = async (
    data: RenameState,
    e?: React.MouseEvent<HTMLDivElement>,
  ) => {
    e?.preventDefault();
    return toast.promise(api.workflow.update(data), {
      loading: "Renaming workflow...",
      success: () => {
        mutate(
          (prev) =>
            prev?.map((page) =>
              page.map((wf) =>
                wf.id === data.id ? { ...wf, name: data.name } : wf,
              ),
            ),
          false,
        );
        setRenameState(null);
        return "Workflow renamed successfully!";
      },
      error: "Failed to rename workflow",
    });
  };

  const { currentPageItems, pagesCount, isEmpty, isLoadingPage } =
    useMemo(() => {
      const currentItems = workflows[activePage - 1] || [];
      const totalPages = workflows.length + (hasMore ? 1 : 0);
      const flatCount = workflows.flat().length;

      return {
        currentPageItems: currentItems,
        pagesCount: totalPages,
        isEmpty: !validating && flatCount === 0,
        isLoadingPage: validating && flatCount === 0,
      };
    }, [activePage, hasMore, validating, workflows]);

  const WorkflowStatus = ({ workflow }: { workflow: Workflows }) => {
    const switchId = `workflow-status-${workflow.id}`;

    return (
      <div
        className="flex items-center gap-2 p-2 cursor-pointer"
        onClick={(e) => {
          e.preventDefault();
          handleCheckedChange(workflow.id, !workflow.isActive);
        }}
      >
        <Label
          htmlFor={switchId}
          className="text-xs text-muted-foreground hidden sm:block w-11 cursor-pointer"
        >
          {workflow.isActive ? "Active" : "Inactive"}
        </Label>
        <Switch id={switchId} checked={workflow.isActive} />
      </div>
    );
  };

  return (
    <ProjectWrapper
      title="Workflow"
      emptyMessage="No workflows yet. Create one to get started."
      pages={pagesCount}
      activePage={activePage}
      isLoading={isLoadingPage}
      isEmpty={isEmpty}
      params={params}
      setParams={setParams}
      setActivePage={setActivePage}
      renameState={renameState}
      setRenameState={setRenameState}
      onRename={handleRename}
    >
      {currentPageItems.map((workflow) => (
        <Link
          key={workflow.id}
          prefetch={false}
          href={`/workflows/${workflow.id}`}
        >
          <ItemCard
            title={workflow.name}
            projectName={workflow.project.name}
            icon={
              workflow.isActive ? (
                <IconBolt className="h-5 w-5 text-green-600 dark:text-green-500" />
              ) : (
                <IconBoltOff className="h-5 w-5 text-muted-foreground" />
              )
            }
            onOpen={(e) => handleOpen(e, workflow.id)}
            onRename={(e) => handleRename(workflow, e)}
            onDelete={(e) => handleDelete(e, workflow.id)}
            openProject={(e) => {
              e.preventDefault();
              router.push(`/projects/${workflow.project.id}`);
            }}
            status={<WorkflowStatus workflow={workflow} />}
            description={[
              `Updated ${intlFormatDistance(new Date(workflow.updatedAt), new Date())}`,
              `Created ${intlFormat(new Date(workflow.createdAt), { month: "short", day: "numeric" })}`,
            ]}
          />
        </Link>
      ))}
    </ProjectWrapper>
  );
}
