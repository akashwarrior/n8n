"use client";

import { intlFormat } from "date-fns";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api-client";
import { toast } from "sonner";
import type { ExecutionStatus, WorkflowExecutions } from "@n8n/db";
import type { SWRInfiniteKeyedMutator } from "swr/infinite";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  IconCircleCheck,
  IconDotsVertical,
  IconExclamationCircle,
  IconLoader,
  IconProgress,
  IconProgressAlert,
} from "@tabler/icons-react";

type StatusConfig = {
  Icon: typeof IconCircleCheck;
  className: string;
};

const STATUS_CONFIG: Record<ExecutionStatus, StatusConfig> = {
  SUCCESS: {
    Icon: IconCircleCheck,
    className: "text-green-500 dark:text-green-400",
  },
  RUNNING: { Icon: IconLoader, className: "animate-spin" },
  PENDING: { Icon: IconProgress, className: "" },
  CANCELLED: { Icon: IconProgressAlert, className: "" },
  ERROR: {
    Icon: IconExclamationCircle,
    className: "text-red-500 dark:text-red-400",
  },
  IDLE: { Icon: IconProgress, className: "text-muted-foreground" },
};

const formatDate = (date: Date) =>
  intlFormat(
    date,
    {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
      second: "2-digit",
    },
    { locale: "en-US" },
  );

const StatusBadge = ({ status }: { status: keyof typeof STATUS_CONFIG }) => {
  const config = STATUS_CONFIG[status] || STATUS_CONFIG.CANCELLED;
  const { Icon, className } = config;
  return (
    <Badge variant="outline" className="text-muted-foreground px-1.5">
      <Icon className={className} />
      {status}
    </Badge>
  );
};

const RowActions = ({ onDelete }: { onDelete: () => void }) => (
  <DropdownMenu>
    <DropdownMenuTrigger asChild>
      <Button
        variant="ghost"
        className="data-[state=open]:bg-muted text-muted-foreground flex size-8"
        size="icon"
      >
        <IconDotsVertical />
        <span className="sr-only">Open menu</span>
      </Button>
    </DropdownMenuTrigger>
    <DropdownMenuContent align="end" className="w-32">
      <DropdownMenuItem variant="destructive" onClick={onDelete}>
        Delete
      </DropdownMenuItem>
    </DropdownMenuContent>
  </DropdownMenu>
);

export type ExecutionRowType = Omit<WorkflowExecutions, "userId"> & {
  workflow: {
    name: string;
  };
};

type ExecutionsPanelProps = {
  items: ExecutionRowType[];
  mutate: SWRInfiniteKeyedMutator<ExecutionRowType[][]>;
};

export function ExecutionsPanel({ items, mutate }: ExecutionsPanelProps) {
  const handleDelete = (id: number) => {
    const deletPromise = api.execution.delete({
      executionId: id,
    });

    toast.promise(deletPromise, {
      loading: "Deleting execution...",
      success: () => {
        mutate(
          (data) => data?.map((item) => item.filter((item) => item.id !== id)),
          false,
        );
        return "Execution deleted successfully";
      },
      error: "Failed to delete execution",
    });
  };

  return (
    <div className="rounded-lg border w-full">
      <Table>
        <TableHeader className="bg-muted sticky top-0 z-10">
          <TableRow>
            <TableHead />
            <TableHead>Workflow</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Started</TableHead>
            <TableHead>Duration</TableHead>
            <TableHead>Exec. ID</TableHead>
            <TableHead className="w-12" />
          </TableRow>
        </TableHeader>
        <TableBody>
          {items.map((row) => (
            <TableRow key={row.id}>
              <TableCell />
              <TableCell>{row.workflow.name}</TableCell>
              <TableCell>
                <StatusBadge status={row.status} />
              </TableCell>
              <TableCell>{formatDate(row.startedAt)}</TableCell>
              <TableCell>{row.duration || 0} ms</TableCell>
              <TableCell>{row.id}</TableCell>
              <TableCell>
                <RowActions onDelete={() => handleDelete(row.id)} />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
