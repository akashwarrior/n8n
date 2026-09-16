"use client";

import Link from "next/link";
import { mutate } from "swr";
import { toast } from "sonner";
import { motion } from "motion/react";
import { useState } from "react";
import { usePathname } from "next/navigation";
import { api } from "@/lib/api-client";
import { useIsMobile } from "@/hooks/use-mobile";
import { unstable_serialize } from "swr/infinite";
import { RenameDialog, RenameState } from "../rename-dialog";
import type { Projects, Workflows } from "@n8n/db";
import { usePaginatedList } from "@/hooks/use-paginated-list";
import { Skeleton } from "@/components/ui/skeleton";
import { keyBuilder } from "@/lib/pagination";
import {
  IconDots,
  IconEdit,
  IconTrash,
  IconFileCode2,
} from "@tabler/icons-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  SidebarGroup,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuAction,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";

export function NavProjects() {
  const pathname = usePathname();
  const {
    items: projects,
    mutate: mutateProjects,
    hasMore,
    loadMore,
    validating,
  } = usePaginatedList<Projects>({
    endpoint: "/api/projects",
  });
  const [renameState, setRenameState] = useState<RenameState | null>(null);
  const isMobile = useIsMobile();

  const handleRenameSuccess = async ({ id, name }: RenameState) => {
    await Promise.all([
      mutateProjects(
        (prev) =>
          prev?.map((projects) =>
            projects.map((project) =>
              project.id === id ? { ...project, name } : project,
            ),
          ),
        false,
      ),
      mutate<(Workflows & { projects: Pick<Projects, "name" | "id"> })[][]>(
        unstable_serialize((index) => keyBuilder(index, "/api/workflows")),
        (prev) =>
          prev?.map((wfs) =>
            wfs.map((wf) =>
              wf.projectId === id
                ? { ...wf, project: { ...wf.projects, name } }
                : wf,
            ),
          ),
        false,
      ),
    ]);
  };

  const handleDelete = async (projectId: string) => {
    const deleteProjectResponse = api.project.delete({
      projectId: projectId,
    });

    toast.promise(deleteProjectResponse, {
      loading: "Deleting project...",
      success: async () => {
        await mutateProjects(
          (prev) =>
            prev?.map((projects) =>
              projects.filter((project) => project.id !== projectId),
            ),
          false,
        );
        await mutate<Workflows[][]>(
          unstable_serialize((index) => keyBuilder(index, "/api/workflows")),
          (prev) =>
            prev?.map((wfs) => wfs.filter((wf) => wf.projectId !== projectId)),
          false,
        );
        return "Project deleted successfully";
      },
      error: "Failed to delete project",
    });
  };

  return (
    <SidebarGroup className="overflow-hidden h-full">
      <SidebarGroupLabel>Projects</SidebarGroupLabel>
      <SidebarMenu className="overflow-y-auto overflow-x-hidden h-full group-data-[collapsible=icon]:[&::-webkit-scrollbar]:hidden">
        {projects.flat().map((project) => {
          const projectUrl = `/projects/${project.id}`;
          const isActive =
            pathname === projectUrl || pathname.startsWith(`${projectUrl}/`);

          return (
            <SidebarMenuItem key={project.id}>
              <SidebarMenuButton
                asChild
                tooltip={project.name}
                isActive={isActive}
              >
                <Link href={projectUrl} prefetch={false}>
                  <IconFileCode2 />
                  <span>{project.name}</span>
                </Link>
              </SidebarMenuButton>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <SidebarMenuAction className="data-[state=open]:bg-accent rounded-sm">
                    <IconDots />
                    <span className="sr-only">More</span>
                  </SidebarMenuAction>
                </DropdownMenuTrigger>
                <DropdownMenuContent
                  className="w-24 rounded-lg"
                  side={isMobile ? "bottom" : "right"}
                  align={isMobile ? "end" : "start"}
                >
                  <DropdownMenuItem onClick={() => setRenameState(project)}>
                    <IconEdit />
                    <span>Rename</span>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    variant="destructive"
                    onClick={() => handleDelete(project.id)}
                  >
                    <IconTrash />
                    <span>Delete</span>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </SidebarMenuItem>
          );
        })}

        {validating && (
          <div className="flex flex-col gap-2 p-1">
            {Array.from({ length: 5 }).map((_, index) => (
              <Skeleton key={index} className="w-full h-8 rounded-lg" />
            ))}
          </div>
        )}

        {hasMore && !validating && (
          <motion.div className="h-4" onViewportEnter={loadMore} />
        )}
      </SidebarMenu>

      <RenameDialog
        title="Project"
        renameState={renameState}
        onRename={async (data) => {
          await api.project.update(data);
          await handleRenameSuccess(data);
        }}
        setIsOpen={(open) => !open && setRenameState(null)}
      />
    </SidebarGroup>
  );
}
