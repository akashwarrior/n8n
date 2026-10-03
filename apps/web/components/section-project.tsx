"use client";

import Link from "next/link";
import { toast } from "sonner";
import { ViewTransition } from "react";
import { useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { api, type Credentials } from "@/lib/api-client";
import { usePaginatedList } from "@/hooks/use-paginated-list";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import { ActionIcon } from "@/components/ui/action-icon";
import { ProjectItem } from "@/components/project/project-item";
import { FilterBar } from "@/components/project/filter-bar";
import { TransitionPanel } from "@/components/ui/transition-panel";
import { PaginationBar } from "@/components/ui/pagination";
import { CredentialsFormDialog } from "@/components/credentials-form-dialog";
import { RenameDialog, type RenameState } from "@/components/rename-dialog";
import type { SWRInfiniteKeyedMutator } from "swr/infinite";
import type { Projects, Workflows } from "@n8n/db";
import { IconBolt, IconBoltOff } from "@tabler/icons-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { intlFormat, intlFormatDistance } from "date-fns";
import {
  ExecutionsPanel,
  type ExecutionRowType,
} from "@/components/project/executions-table";

type WorkflowWithProject = Workflows & {
  project: Pick<Projects, "name" | "id">;
};
type CredentialWithProject = Credentials & {
  project: Pick<Projects, "name" | "id">;
};

const ENDPOINTS = [
  "/api/workflows",
  "/api/credentials",
  "/api/executions",
] as const;

const PROJECT_TABS = [
  {
    label: "Workflows",
    slug: "workflows",
    emptyMessage: "No workflows yet. Create one to get started.",
  },
  {
    label: "Credentials",
    slug: "credentials",
    emptyMessage: "No credentials stored. Add your first API key or secret.",
  },
  {
    label: "Executions",
    slug: "executions",
    emptyMessage: "No execution results.",
  },
] as const;

const TRANSITION_VARIANTS = {
  enter: (d: number) => ({
    x: d > 0 ? 50 : -50,
    opacity: 0,
    height: "auto",
    position: "initial",
  }),
  center: { x: 0, opacity: 1, height: "auto" },
  exit: (d: number) => ({
    x: d < 0 ? 50 : -50,
    opacity: 0,
    position: "absolute",
    top: 0,
    width: "100%",
  }),
} as const;

const TRANSITION_CONFIG = {
  x: { type: "spring", stiffness: 400, damping: 40 },
  opacity: { duration: 0.15 },
} as const;

type TabContentProps = {
  error: boolean;
  isEmpty: boolean;
  isLoading: boolean;
  emptyMessage: string;
  label: string;
  children: ReactNode;
};

function TabContent({
  error,
  isEmpty,
  isLoading,
  emptyMessage,
  label,
  children,
}: TabContentProps) {
  if (error) {
    return (
      <div className="flex items-center justify-center py-12 px-4 rounded-none border border-border bg-destructive/10 w-full">
        <p className="text-sm font-mono text-destructive uppercase tracking-widest">
          Unable to load {label.toLowerCase()}.
        </p>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="flex flex-col gap-0 w-full border-t border-border">
        {[1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-[72px] w-full rounded-none border-b border-border" />
        ))}
      </div>
    );
  }

  if (isEmpty) {
    return (
      <div className="flex flex-col items-center justify-center py-16 px-4 rounded-none border border-border w-full bg-card/50">
        <p className="text-[11px] font-mono uppercase tracking-widest text-muted-foreground">{emptyMessage}</p>
      </div>
    );
  }

  return children;
}

type ListProps<T> = {
  items: T[];
  mutate: SWRInfiniteKeyedMutator<T[][]>;
  onRename: (state: RenameState) => void;
};

function WorkflowsList({
  items,
  mutate,
  onRename,
}: ListProps<WorkflowWithProject>) {
  const router = useRouter();

  const handleToggle = async (e: React.MouseEvent, wf: WorkflowWithProject) => {
    e.preventDefault();
    try {
      await api.workflow.update({ id: wf.id, isActive: !wf.isActive });
      mutate(
        (prev) =>
          prev?.map((page) =>
            page.map((w) =>
              w.id === wf.id ? { ...w, isActive: !wf.isActive } : w,
            ),
          ),
        false,
      );
    } catch {
      toast.error("Could not update workflow status");
    }
  };

  const handleDelete = (id: string) => {
    toast.promise(api.workflow.delete({ id }), {
      loading: "Deleting workflow...",
      success: () => {
        mutate(
          (prev) => prev?.map((page) => page.filter((w) => w.id !== id)),
          false,
        );
        return "Workflow deleted!";
      },
      error: "Failed to delete workflow.",
    });
  };

  return (
    <div className="w-full flex flex-col gap-3">
      {items.map((wf) => (
        <Link key={wf.id} prefetch={false} href={`/workflows/${wf.id}`}>
          <ProjectItem
            title={wf.name}
            projectName={wf.project.name}
            icon={
              wf.isActive ? (
                <IconBolt className="h-5 w-5 text-green-600 dark:text-green-500" />
              ) : (
                <IconBoltOff className="h-5 w-5 text-muted-foreground" />
              )
            }
            onOpen={() => router.push(`/workflows/${wf.id}`)}
            onRename={() => onRename(wf)}
            onDelete={() => handleDelete(wf.id)}
            openProject={() => router.push(`/projects/${wf.project.id}`)}
            status={
              <div
                className="flex items-center gap-2 p-2 cursor-pointer"
                onClick={(e) => handleToggle(e, wf)}
              >
                <Label
                  htmlFor={`wf-${wf.id}`}
                  className="text-xs text-muted-foreground hidden sm:block w-11 cursor-pointer"
                >
                  {wf.isActive ? "Active" : "Inactive"}
                </Label>
                <Switch id={`wf-${wf.id}`} checked={wf.isActive} />
              </div>
            }
            description={[
              `Updated ${intlFormatDistance(new Date(wf.updatedAt), new Date())}`,
              `Created ${intlFormat(new Date(wf.createdAt), { month: "short", day: "numeric" })}`,
            ]}
          />
        </Link>
      ))}
    </div>
  );
}

function CredentialsList({
  items,
  mutate,
  onRename,
}: ListProps<CredentialWithProject>) {
  const router = useRouter();
  const [selected, setSelected] = useState<CredentialWithProject | null>(null);

  const handleDelete = (id: string) => {
    toast.promise(api.credential.delete({ credentialId: id }), {
      loading: "Deleting credential...",
      success: () => {
        mutate(
          (prev) => prev?.map((page) => page.filter((c) => c.id !== id)),
          false,
        );
        return "Credential deleted!";
      },
      error: "Failed to delete credential.",
    });
  };

  return (
    <div className="w-full flex flex-col gap-3">
      {items.map((cred) => (
        <ProjectItem
          key={cred.id}
          title={cred.name}
          projectName={cred.project.name}
          icon={<ActionIcon type={cred.type} className="size-6" />}
          onOpen={() => setSelected(cred)}
          onRename={() => onRename(cred)}
          onDelete={() => handleDelete(cred.id)}
          openProject={() => router.push(`/projects/${cred.project.id}`)}
          description={[
            cred.type || "API Key",
            `Updated ${intlFormatDistance(new Date(cred.updatedAt), new Date())}`,
          ]}
        />
      ))}
      {selected && (
        <CredentialsFormDialog
          open
          mode="edit"
          onClose={() => setSelected(null)}
          onSuccess={() => mutate()}
          credentials={selected}
        />
      )}
    </div>
  );
}

export function SectionProject({
  params: projectParams,
}: {
  params?: { projectId: string };
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const getInitialTab = () =>
    Math.max(
      PROJECT_TABS.findIndex(
        (t) => t.slug === searchParams.get("tab")?.toLowerCase(),
      ),
      0,
    );

  const [activeIndex, setActiveIndex] = useState(getInitialTab);
  const [direction, setDirection] = useState(1);
  const [renameState, setRenameState] = useState<RenameState | null>(null);

  const {
    items,
    validating,
    hasMore,
    error,
    params,
    activePage,
    setParams,
    setActivePage,
    mutate,
  } = usePaginatedList<
    WorkflowWithProject | CredentialWithProject | ExecutionRowType
  >({
    endpoint: ENDPOINTS[activeIndex],
    params: projectParams,
  });

  const currentItems = items;
  const isEmpty = !validating && currentItems.length === 0;
  const totalPages =
    Math.ceil(items.length / params.limit) + (hasMore ? 1 : 0);

  const handleTabChange = (index: number) => {
    const p = new URLSearchParams(searchParams.toString());
    p.set("tab", PROJECT_TABS[index].slug);
    router.replace(`${pathname}?${p.toString()}`, { scroll: false });
    setDirection(index > activeIndex ? 1 : -1);
    setActiveIndex(index);
  };

  const handleRename = async (data: RenameState) => {
    try {
      if (activeIndex === 0) await api.workflow.update(data);
      else if (activeIndex === 1) await api.credential.update(data);
      mutate(
        (prev) =>
          prev?.map((page) =>
            page.map((item) =>
              item.id === data.id ? { ...item, name: data.name } : item,
            ),
          ),
        false,
      );
    } catch {
      toast.error(
        `Failed to rename ${PROJECT_TABS[activeIndex].label.toLowerCase()}`,
      );
    }
    setRenameState(null);
  };

  const tabContentProps: Omit<TabContentProps, "children"> = {
    error: !!error,
    isEmpty,
    isLoading: validating,
    emptyMessage: PROJECT_TABS[activeIndex].emptyMessage,
    label: PROJECT_TABS[activeIndex].label,
  };

  return (
    <ViewTransition name="section-project">
      <div className="w-full space-y-5">
        <div className="inline-flex border border-border bg-card w-full sm:w-auto">
          {PROJECT_TABS.map((tab, i) => (
            <button
              key={tab.slug}
              onClick={() => handleTabChange(i)}
              className={cn(
                "px-6 py-3 text-[11px] font-mono tracking-widest uppercase transition-all flex-1 sm:flex-none border-r border-border last:border-r-0",
                activeIndex === i
                  ? "bg-foreground text-background font-medium"
                  : "text-muted-foreground hover:bg-muted/50 hover:text-foreground",
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <FilterBar params={params} setParams={setParams} />

        <div className="min-h-38">
          <TransitionPanel
            activeIndex={activeIndex}
            variants={TRANSITION_VARIANTS}
            transition={TRANSITION_CONFIG}
            custom={direction}
          >
            <TabContent key="workflows" {...tabContentProps}>
              <WorkflowsList
                items={currentItems as WorkflowWithProject[]}
                mutate={
                  mutate as SWRInfiniteKeyedMutator<WorkflowWithProject[][]>
                }
                onRename={setRenameState}
              />
            </TabContent>
            <TabContent key="credentials" {...tabContentProps}>
              <CredentialsList
                items={currentItems as CredentialWithProject[]}
                mutate={
                  mutate as SWRInfiniteKeyedMutator<CredentialWithProject[][]>
                }
                onRename={setRenameState}
              />
            </TabContent>
            <TabContent key="executions" {...tabContentProps}>
              <ExecutionsPanel
                items={currentItems as ExecutionRowType[]}
                mutate={mutate as SWRInfiniteKeyedMutator<ExecutionRowType[][]>}
              />
            </TabContent>
          </TransitionPanel>
        </div>

        <PaginationBar
          currentPage={activePage}
          totalPages={totalPages}
          pageSize={params.limit}
          setPage={setActivePage}
          setPageSize={(size) => setParams({ ...params, limit: size, skip: 0 })}
        />

        <RenameDialog
          title={activeIndex === 0 ? "Workflow" : "Credential"}
          renameState={renameState}
          onRename={handleRename}
          setIsOpen={(open) => !open && setRenameState(null)}
        />
      </div>
    </ViewTransition>
  );
}
