"use client";

import { useAtom, useAtomValue, useSetAtom } from "jotai";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { ActionIcon } from "../ui/action-icon";
import {
  ChevronUp,
  FileQuestion,
  Loader2,
  MousePointerClick,
} from "lucide-react";
import type { NodeExecutions } from "@n8n/db";
import type { ProviderType } from "@n8n/actions/types";
import {
  Disclosure,
  DisclosureContent,
  DisclosureTrigger,
} from "@/components/ui/disclosure";
import {
  logsPanelOpenAtom,
  activeTabAtom,
  selectedExecutionAtom,
  selectedNodeAtom,
} from "@/store/execution-store";
import {
  formatDuration,
  getStatusConfig,
  isActiveStatus,
  getNodeDisplayInfo,
} from "@/lib/execution-ui";

export function LogsPanel() {
  const [isPanelOpen, setIsPanelOpen] = useAtom(logsPanelOpenAtom);
  const [activeTab, setActiveTab] = useAtom(activeTabAtom);
  const selectNode = useSetAtom(selectedNodeAtom);
  const execution = useAtomValue(selectedExecutionAtom);
  const selectedNode = useAtomValue(selectedNodeAtom);

  if (!execution) return null;

  const execStatus = getStatusConfig(execution.status);
  const isExecActive = isActiveStatus(execution.status);

  return (
    <Disclosure
      open={isPanelOpen}
      onOpenChange={setIsPanelOpen}
      className="shrink-0 border-t bg-card"
    >
      <DisclosureTrigger>
        <div className="flex cursor-pointer items-center justify-between px-3 py-2 transition-colors hover:bg-accent/50 sm:px-4">
          <span className="text-sm font-medium">Logs</span>
          <ChevronUp
            className={cn(
              "size-4 text-muted-foreground transition-transform",
              isPanelOpen ? "rotate-0" : "rotate-180",
            )}
          />
        </div>
      </DisclosureTrigger>

      <DisclosureContent>
        <div className="flex h-auto flex-col border-t sm:h-56 sm:flex-row">
          <div className="flex w-full shrink-0 flex-col overflow-y-auto p-1.5 sm:w-56 lg:w-64">
            <div className="flex items-center gap-1.5 rounded-md p-1.5 text-sm">
              <span
                className={cn(
                  "flex items-center gap-1 font-medium",
                  execStatus.textClass,
                )}
              >
                {isExecActive && <Loader2 className="size-3 animate-spin" />}
                {execStatus.label}
              </span>
              {!isExecActive && (
                <span className="text-xs text-muted-foreground">
                  in {formatDuration(execution.duration)}
                </span>
              )}
            </div>

            <ul className="ml-2 mt-1 space-y-0.5">
              {execution.nodeExecutions.map((node) => {
                const status = getStatusConfig(node.status);
                const isActive = isActiveStatus(node.status);
                const info = getNodeDisplayInfo(node);

                return (
                  <li key={node.id}>
                    <button
                      type="button"
                      onClick={() => selectNode(node)}
                      className={cn(
                        "flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm transition-colors",
                        selectedNode?.id === node.id
                          ? "bg-accent"
                          : "hover:bg-accent/50",
                      )}
                    >
                      {isActive ? (
                        <Loader2
                          className={cn(
                            "size-3.5 shrink-0 animate-spin",
                            status.textClass,
                          )}
                        />
                      ) : (
                        <ActionIcon type={node.nodeType as ProviderType} />
                      )}
                      <span className="truncate">{info.name}</span>
                      <span
                        className={cn(
                          "ml-auto shrink-0 text-[10px] font-medium uppercase",
                          status.textClass,
                        )}
                      >
                        {status.label}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>

          <Separator orientation="vertical" className="hidden sm:block" />
          <Separator orientation="horizontal" className="sm:hidden" />

          {selectedNode ? (
            <NodeDataPanel
              node={selectedNode}
              activeTab={activeTab}
              onTabChange={setActiveTab}
            />
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-muted-foreground">
              <div className="rounded-full bg-muted p-3">
                <MousePointerClick className="size-5" />
              </div>
              <p className="text-sm font-medium">No node selected</p>
              <p className="text-xs">Click on a node to view details</p>
            </div>
          )}
        </div>
      </DisclosureContent>
    </Disclosure>
  );
}

function NodeDataPanel({
  node,
  activeTab,
  onTabChange,
}: {
  node: NodeExecutions;
  activeTab: "input" | "output";
  onTabChange: (tab: "input" | "output") => void;
}) {
  const status = getStatusConfig(node.status);
  const isActive = isActiveStatus(node.status);
  const info = getNodeDisplayInfo(node);
  const data = activeTab === "input" ? node.input : node.output;
  const hasData = data != null;

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col">
      <div className="flex flex-col gap-2 border-b px-3 py-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-2">
          {isActive ? (
            <Loader2
              className={cn("size-4 shrink-0 animate-spin", status.textClass)}
            />
          ) : (
            <ActionIcon type={node.nodeType as ProviderType} />
          )}
          <div className="min-w-0">
            <p className="truncate text-sm font-medium">{info.name}</p>
            <p className="text-[10px] text-muted-foreground">
              {info.providerLabel} • {info.actionLabel}
            </p>
          </div>
          <span className={cn("shrink-0 text-xs", status.textClass)}>
            {status.label}
            {!isActive && ` in ${formatDuration(node.duration)}`}
          </span>
        </div>

        <div className="flex shrink-0 gap-1">
          {(["input", "output"] as const).map((tab) => (
            <Button
              key={tab}
              variant={activeTab === tab ? "secondary" : "ghost"}
              size="sm"
              className="h-7 px-2.5 text-xs capitalize"
              onClick={() => onTabChange(tab)}
            >
              {tab}
            </Button>
          ))}
        </div>
      </div>

      <div className="flex-1 overflow-auto p-3">
        <p className="mb-2 text-xs font-medium uppercase text-muted-foreground">
          {activeTab}
        </p>
        {isActive ? (
          <div className="flex flex-col items-center justify-center gap-2 py-8 text-muted-foreground">
            <Loader2 className="size-6 animate-spin" />
            <p className="text-xs">Waiting for execution...</p>
          </div>
        ) : hasData ? (
          <>
            <Card className="overflow-x-auto bg-muted/50 p-3">
              <code className="whitespace-pre text-xs">
                {JSON.stringify(data, null, 2)}
              </code>
            </Card>
            {node.error && activeTab === "output" && (
              <Card className="mt-2 border-destructive/50 bg-destructive/5">
                <CardContent className="p-2.5">
                  <p className="text-xs text-destructive">{node.error}</p>
                </CardContent>
              </Card>
            )}
          </>
        ) : (
          <div className="flex flex-col items-center justify-center gap-2 py-8 text-muted-foreground">
            <FileQuestion className="size-6" />
            <p className="text-xs">No {activeTab} data available</p>
          </div>
        )}
      </div>
    </div>
  );
}
