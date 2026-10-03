"use client";

import { cn } from "@/lib/utils";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { ArrowRight, Inbox, Loader2 } from "lucide-react";
import { useAtom, useAtomValue, useSetAtom } from "jotai";
import { format } from "date-fns";
import { motion } from "motion/react";
import {
  executionsAtom,
  selectedExecutionAtom,
  sidebarOpenAtom,
  type ExecutionWithNodes,
  autoRefreshAtom,
} from "@/store/execution-store";
import {
  formatDuration,
  getStatusConfig,
  isActiveStatus,
} from "@/lib/execution-ui";

interface ExecutionsSidebarProps {
  isLoading?: boolean;
  loadMore: () => void;
}

function ExecutionSkeleton() {
  return (
    <div className="flex items-center justify-between gap-2 px-3 py-2.5">
      <div className="flex flex-col gap-1.5">
        <Skeleton className="h-4 w-28" />
        <Skeleton className="h-3 w-20" />
      </div>
      <Skeleton className="size-4 rounded-full" />
    </div>
  );
}

export function ExecutionsSidebar({
  isLoading = false,
  loadMore,
}: ExecutionsSidebarProps) {
  const executions = useAtomValue(executionsAtom);
  const [autoRefresh, setAutoRefresh] = useAtom(autoRefreshAtom);
  const [selectedExecution, setSelectedExecution] = useAtom(
    selectedExecutionAtom,
  );
  const setIsSidebarOpen = useSetAtom(sidebarOpenAtom);

  const handleSelect = (execution: ExecutionWithNodes) => {
    setSelectedExecution(execution);
    if (window.innerWidth < 768) setIsSidebarOpen(false);
  };

  return (
    <nav className="flex h-full w-full flex-col overflow-x-hidden">
      <div className="flex items-center justify-between gap-2 border-b px-3 py-5">
        <span className="text-sm font-semibold">Executions</span>
        <div className="flex items-center gap-2">
          <Label
            htmlFor="auto-refresh"
            className="cursor-pointer whitespace-nowrap text-xs text-muted-foreground"
          >
            Auto refresh
          </Label>
          <Switch
            id="auto-refresh"
            checked={autoRefresh}
            onCheckedChange={setAutoRefresh}
          />
        </div>
      </div>

      {isLoading ? (
        <div className="flex-1 space-y-1 py-1">
          {Array.from({ length: 5 }).map((_, i) => (
            <ExecutionSkeleton key={i} />
          ))}
        </div>
      ) : executions.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 p-4 text-muted-foreground">
          <div className="rounded-full bg-muted p-3">
            <Inbox className="size-6" />
          </div>
          <div className="text-center">
            <p className="text-sm font-medium">No executions yet</p>
            <p className="text-xs">Run your workflow to see executions</p>
          </div>
        </div>
      ) : (
        <ul className="flex-1 overflow-y-auto">
          {executions.map((execution) => {
            const isSelected =
              (selectedExecution || executions[0]).id === execution.id;
            const statusConfig = getStatusConfig(execution.status);
            const isActive = isActiveStatus(execution.status);

            return (
              <li key={execution.id}>
                <button
                  type="button"
                  onClick={() => handleSelect(execution)}
                  className={cn(
                    "group flex w-full items-center justify-between gap-2 overflow-hidden border-l-2 px-3 py-2.5 text-left transition-colors",
                    "hover:bg-accent/50 focus-visible:bg-accent focus-visible:outline-none",
                    isSelected
                      ? "border-l-primary bg-accent"
                      : "border-l-transparent",
                  )}
                >
                  <div className="flex min-w-0 flex-col gap-0.5">
                    <span className="truncate text-sm font-medium">
                      {format(execution.startedAt, "MMM d, HH:mm:ss")}
                    </span>
                    <span
                      className={cn(
                        "flex items-center gap-1 truncate text-xs",
                        statusConfig.textClass,
                      )}
                    >
                      {isActive && <Loader2 className="size-3 animate-spin" />}
                      {statusConfig.label}
                      {!isActive && ` in ${formatDuration(execution.duration)}`}
                    </span>
                  </div>
                  <ArrowRight
                    className={cn(
                      "size-4 shrink-0 transition-all duration-200",
                      "group-hover:rotate-0 group-hover:opacity-100",
                      isSelected
                        ? "rotate-0 opacity-100"
                        : "-rotate-45 opacity-50",
                    )}
                  />
                </button>
              </li>
            );
          })}
          <motion.li className="h-4" onViewportEnter={loadMore} />
        </ul>
      )}
    </nav>
  );
}
