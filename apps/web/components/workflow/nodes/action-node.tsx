"use client";

import type { NodeProps } from "@xyflow/react";
import { memo } from "react";
import { PROVIDERS } from "@n8n/actions";
import { ActionIcon } from "@/components/ui/action-icon";
import { ProviderType } from "@n8n/actions/types";
import { cn } from "@/lib/utils";
import type { WorkflowNodeData } from "@/lib/workflow-types";
import { Check, EyeOff, PlusIcon, XCircle } from "lucide-react";
import type { ExecutionStatus } from "@n8n/db";
import {
  Node,
  NodeDescription,
  NodeTitle,
} from "@/components/flow/node";

const StatusBadge = ({ status }: { status?: ExecutionStatus }) => {
  if (
    !status ||
    status === "PENDING" ||
    status === "RUNNING" ||
    status === "IDLE"
  ) {
    return null;
  }

  let StatusIcon = Check;

  if (status === "ERROR") {
    StatusIcon = XCircle;
  }

  return (
    <div
      className={cn(
        "absolute top-2 right-2 rounded-full p-1.5 shadow-sm",
        status === "SUCCESS" && "bg-green-500",
        status === "ERROR" && "bg-red-500",
      )}
    >
      <StatusIcon className="size-3 text-white" strokeWidth={3} />
    </div>
  );
};

type ActionNodeProps = NodeProps & {
  data?: WorkflowNodeData;
  id: string;
};

export const ActionNode = memo(({ data, selected }: ActionNodeProps) => {
  if (!data) {
    return null;
  }

  const actionId = (data.config?.actionId as string) || "";
  const isDisabled = data.enabled === false;
  const status = data.status;

  if (!actionId) {
    return (
      <Node
        className={cn(
          "flex h-44 w-44 flex-col items-center justify-center shadow-sm transition-all duration-200",
          selected && "border-primary ring-2 ring-primary/20",
          isDisabled && "opacity-60",
        )}
        handles={{ target: true, source: true }}
        status={status}
      >
        {isDisabled && (
          <div className="absolute top-2 left-2 rounded-full bg-muted p-1.5">
            <EyeOff className="size-3 text-muted-foreground" />
          </div>
        )}
        <div className="flex flex-col items-center justify-center gap-3 p-5">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-muted">
            <PlusIcon className="size-6 text-muted-foreground" />
          </div>
          <div className="flex flex-col items-center gap-1 text-center">
            <NodeTitle className="text-sm font-medium">
              {data.label || "Action"}
            </NodeTitle>
            <NodeDescription className="text-xs">
              Select an action
            </NodeDescription>
          </div>
        </div>
      </Node>
    );
  }

  const provider = PROVIDERS.find(
    (provider) => provider.type === data.provider,
  );
  const action = provider?.actions.find((action) => action.id === actionId);
  const isTrigger = data.provider === "triggers";

  const displayDescription = data.description || action?.description;

  return (
    <Node
      className={cn(
        "relative flex h-44 w-44 flex-col items-center justify-center shadow-sm transition-all duration-200",
        selected && "border-primary ring-2 ring-primary/20",
        isDisabled && "opacity-60",
      )}
      handles={{ target: !isTrigger, source: true }}
      status={status}
    >
      {isDisabled && (
        <div className="absolute top-2 left-2 rounded-full bg-muted p-1.5">
          <EyeOff className="size-3 text-muted-foreground" />
        </div>
      )}

      <StatusBadge status={status} />

      <div className="flex flex-col items-center justify-center gap-3 p-5">
        <ActionIcon type={data.provider as ProviderType} actionId={actionId} />

        <div className="flex flex-col items-center gap-1 text-center">
          <NodeTitle className="text-sm font-medium">
            {data.label || action?.label}
          </NodeTitle>

          {displayDescription && (
            <NodeDescription className="text-xs">
              {displayDescription}
            </NodeDescription>
          )}
        </div>
      </div>
    </Node>
  );
});

ActionNode.displayName = "ActionNode";
