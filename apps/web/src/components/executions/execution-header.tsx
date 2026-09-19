"use client";

import { cn } from "@/lib/utils";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { format } from "date-fns";
import { api } from "@/lib/api-client";
import { toast } from "sonner";
import { useAtom } from "jotai";
import { mutate } from "swr";
import { unstable_serialize } from "swr/infinite";
import { keyBuilder } from "@/lib/pagination";
import { Copy, Loader2, PanelLeft, PanelLeftClose, Trash2 } from "lucide-react";
import {
  selectedExecutionAtom,
  formatDuration,
  getStatusConfig,
  isActiveStatus,
  sidebarOpenAtom,
} from "@/store/execution-store";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "../ui/dialog";

export function ExecutionHeader() {
  const [isSidebarOpen, setIsSidebarOpen] = useAtom(sidebarOpenAtom);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [execution, setExecution] = useAtom(selectedExecutionAtom);

  if (!execution) return null;

  const statusConfig = getStatusConfig(execution.status);
  const isActive = isActiveStatus(execution.status);

  const handleDeleteExecution = () => {
    const executionDeletePromise = api.execution.delete({
      executionId: execution.id,
    });
    toast.promise(executionDeletePromise, {
      loading: "Deleting execution...",
      success: () => {
        mutate(
          unstable_serialize((index) =>
            keyBuilder(
              index,
              `/api/workflows/${execution.workflowId}/executions`,
            ),
          ),
          false,
        );
        return "Execution deleted successfully";
      },
      error: "Failed to delete execution",
      finally: () => {
        setExecution(null);
        setShowDeleteDialog(false);
      },
    });
  };

  return (
    <header className="flex items-center justify-between gap-2 border-b bg-card px-3 py-2.5 sm:px-4 sm:py-3">
      <div className="flex items-center gap-2">
        <Button
          size="icon-sm"
          variant="ghost"
          onClick={() => setIsSidebarOpen((prev) => !prev)}
        >
          {isSidebarOpen ? <PanelLeftClose /> : <PanelLeft />}
        </Button>

        <div className="flex flex-col gap-0.5">
          <span className="truncate text-sm font-semibold sm:text-base">
            {format(execution.startedAt, "MMM d, HH:mm:ss")}
          </span>
          <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm">
            <Badge className={cn("text-xs", statusConfig.badgeClass)}>
              {isActive && <Loader2 className="mr-1 size-3 animate-spin" />}
              {statusConfig.label}
            </Badge>
            <span className="whitespace-nowrap text-muted-foreground">
              {isActive
                ? "started"
                : `in ${formatDuration(execution.duration)}`}{" "}
              | ID#{execution.id}
            </span>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-1">
        <Button size="icon-sm" variant="outline" title="Copy to editor">
          <Copy className="size-3.5" />
        </Button>
        <Button
          size="icon-sm"
          variant="ghost"
          onClick={() => setShowDeleteDialog(true)}
          title="Delete execution"
        >
          <Trash2 className="size-4" />
        </Button>
      </div>

      <Dialog onOpenChange={setShowDeleteDialog} open={showDeleteDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Execution</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete this execution? This will
              permanently delete the execution. This cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              onClick={() => setShowDeleteDialog(false)}
              variant="outline"
            >
              Cancel
            </Button>
            <Button onClick={handleDeleteExecution} variant="destructive">
              Delete Execution
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </header>
  );
}
