"use client";

import { useEffect } from "react";
import { useAtom, useAtomValue, useSetAtom } from "jotai";
import { useParams } from "next/navigation";
import { cn } from "@/lib/utils";
import { usePaginatedList } from "@/hooks/use-paginated-list";
import { ExecutionsSidebar } from "./executions-sidebar";
import { ExecutionHeader } from "./execution-header";
import { WorkflowPreview } from "./workflow-preview";
import { Button } from "../ui/button";
import { LogsPanel } from "./logs-panel";
import { MousePointerClick, PanelLeft } from "lucide-react";
import {
  type ExecutionWithNodes,
  executionsAtom,
  sidebarOpenAtom,
  selectedExecutionAtom,
  autoRefreshAtom,
} from "@/store/execution-store";
import { isActiveStatus } from "@/lib/execution-ui";

export function Executions() {
  const { workflowId } = useParams<{ workflowId: string }>();
  const {
    items,
    validating: isLoading,
    loadMore,
    mutate,
  } = usePaginatedList<ExecutionWithNodes>({
    endpoint: `/api/executions`,
    params: { workflowId },
  });

  const setExecutions = useSetAtom(executionsAtom);
  const [selectedExecution, setSelectedExecution] = useAtom(
    selectedExecutionAtom,
  );
  const [isSidebarOpen, setIsSidebarOpen] = useAtom(sidebarOpenAtom);
  const autoRefresh = useAtomValue(autoRefreshAtom);

  useEffect(() => {
    setExecutions(items);

    if (!items.length) {
      setSelectedExecution(null);
      return;
    }

    if (
      !selectedExecution ||
      !items.some((execution) => execution.id === selectedExecution.id)
    ) {
      setSelectedExecution(items[0]);
    }
  }, [items, selectedExecution, setExecutions, setSelectedExecution]);

  useEffect(() => {
    if (!autoRefresh) return;

    const hasActive = items.some((execution) =>
      isActiveStatus(execution.status),
    );
    if (!hasActive) return;

    const interval = setInterval(() => {
      mutate();
    }, 3000);

    return () => clearInterval(interval);
  }, [autoRefresh, items, mutate]);

  const toggleSidebar = () => setIsSidebarOpen((prev) => !prev);

  return (
    <div className="relative flex h-full w-full overflow-hidden">
      <aside
        className={cn(
          "absolute inset-y-0 left-0 z-40 flex w-64 flex-col border-r bg-card transition-all duration-300",
          "md:relative md:translate-x-0",
          isSidebarOpen
            ? "translate-x-0 opacity-100 md:w-64 lg:w-72"
            : "-translate-x-full opacity-0 md:w-0 md:overflow-hidden",
        )}
      >
        <ExecutionsSidebar loadMore={loadMore} isLoading={isLoading} />
      </aside>

      {isSidebarOpen && (
        <div
          className="absolute inset-0 z-20 bg-background/80 md:hidden"
          onClick={toggleSidebar}
        />
      )}

      <main className="flex min-h-0 min-w-0 flex-1 flex-col">
        {selectedExecution ? (
          <>
            <ExecutionHeader />
            <WorkflowPreview />
            <LogsPanel />
          </>
        ) : (
          <>
            <header className="flex items-center gap-2 border-b bg-card px-3 py-2.5 sm:px-4 sm:py-3">
              <Button size="icon-sm" variant="ghost" onClick={toggleSidebar}>
                <PanelLeft />
              </Button>
              <span className="text-sm text-muted-foreground">
                Select an execution
              </span>
            </header>
            <div className="flex h-full flex-col items-center justify-center gap-4 text-muted-foreground">
              <div className="rounded-full bg-muted p-4">
                <MousePointerClick className="size-8" />
              </div>
              <div className="text-center">
                <p className="text-sm font-medium">No execution selected</p>
                <p className="text-xs">
                  Select an execution from the sidebar to view details
                </p>
              </div>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
