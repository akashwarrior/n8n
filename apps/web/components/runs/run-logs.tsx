"use client"

import { useState } from "react"
import { Check, CircleAlert, Copy } from "lucide-react"
import { toast } from "sonner"
import type { NodeExecution } from "@n8n/db"
import {
  getStatusMeta,
  getStepDisplayInfo,
  isActiveStatus,
} from "@/lib/executions"
import { formatDuration } from "@/lib/format"
import { cn } from "@/lib/utils"
import { ActionTile } from "@/components/action-icon"
import { StatusBadge } from "@/components/status-badge"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Item, ItemGroup } from "@/components/ui/item"
import { ScrollArea } from "@/components/ui/scroll-area"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"

type Pane = "output" | "input"

type LoopIterationEntry = {
  index: number
  status: string
  input?: unknown
  output?: unknown
  error?: string | null
  durationMs: number
}

function getLoopIterations(value: unknown): LoopIterationEntry[] | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null
  const record = value as Record<string, unknown>
  if (!Array.isArray(record.iterations) || record.iterations.length === 0) {
    return null
  }
  const first = record.iterations[0]
  if (
    !first ||
    typeof first !== "object" ||
    typeof (first as Record<string, unknown>).index !== "number" ||
    typeof (first as Record<string, unknown>).status !== "string"
  ) {
    return null
  }
  return record.iterations as LoopIterationEntry[]
}

type RunLogsProps = {
  steps: NodeExecution[]
  selected: NodeExecution | null
  onSelect: (nodeId: string) => void
}

export function RunLogs({ steps, selected, onSelect }: RunLogsProps) {
  const [pane, setPane] = useState<Pane>("output")

  return (
    <div className="flex h-[45%] min-h-[min(15rem,40svh)] shrink-0 flex-col border-t bg-background md:flex-row">
      <ItemGroup className="min-w-0 shrink-0 flex-row overflow-x-auto border-b p-2 has-data-[size=sm]:gap-0.5 md:w-64 md:flex-col md:overflow-x-hidden md:overflow-y-auto md:border-r md:border-b-0">
        {steps.map((step, index) => {
          const info = getStepDisplayInfo(step)
          const meta = getStatusMeta(step.status)
          return (
            <div role="listitem" key={step.id} className="shrink-0">
              <Item
                size="sm"
                render={<button type="button" />}
                onClick={() => onSelect(step.nodeId)}
                aria-current={step.id === selected?.id}
                className="shrink-0 flex-nowrap gap-2.5 px-2.5 py-1.5 text-left hover:bg-muted aria-current:bg-accent aria-current:text-accent-foreground"
              >
                <span className="w-4 font-mono text-[10px] text-muted-foreground">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <ActionTile
                  size="sm"
                  provider={step.provider}
                  actionId={step.actionId ?? undefined}
                />
                <span className="max-w-40 truncate md:flex-1">{info.name}</span>
                <span
                  className={cn(
                    "size-1.5 shrink-0 rounded-full",
                    meta.dot,
                    isActiveStatus(step.status) && "animate-pulse"
                  )}
                />
              </Item>
            </div>
          )
        })}
      </ItemGroup>

      {selected ? (
        <StepDetail
          key={selected.id}
          step={selected}
          pane={pane}
          onPaneChange={setPane}
        />
      ) : (
        <p className="m-auto text-sm text-muted-foreground">
          Select a step to read its log.
        </p>
      )}
    </div>
  )
}

function StepDetail({
  step,
  pane,
  onPaneChange,
}: {
  step: NodeExecution
  pane: Pane
  onPaneChange: (pane: Pane) => void
}) {
  const info = getStepDisplayInfo(step)
  const active = isActiveStatus(step.status)
  const iterations = getLoopIterations(step.output)
  const [iterationSelection, setIterationSelection] = useState("all")

  const selectedIteration =
    iterations && iterationSelection !== "all"
      ? iterations.find((entry) => String(entry.index) === iterationSelection)
      : null

  const data = selectedIteration
    ? pane === "input"
      ? selectedIteration.input
      : selectedIteration.output
    : pane === "input"
      ? step.input
      : step.output

  const errorMessage = selectedIteration ? selectedIteration.error : step.error

  const iterationOptions = iterations
    ? [
        { value: "all", label: `All ${iterations.length} iterations` },
        ...iterations.map((entry) => ({
          value: String(entry.index),
          label: `Item #${entry.index + 1} · ${getStatusMeta(entry.status).label}`,
        })),
      ]
    : []

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b px-4 py-2.5">
        <div className="min-w-0">
          <p className="truncate text-sm font-medium">{info.name}</p>
          <p className="text-xs text-muted-foreground">
            {info.providerLabel} · {info.actionLabel}
          </p>
        </div>
        <StatusBadge status={selectedIteration?.status ?? step.status} />
        {!active &&
          (selectedIteration?.durationMs ?? step.durationMs) != null && (
            <span className="font-mono text-xs text-muted-foreground">
              {formatDuration(selectedIteration?.durationMs ?? step.durationMs)}
            </span>
          )}
        <div className="ml-auto flex items-center gap-2">
          {iterations && (
            <Select
              value={iterationSelection}
              items={iterationOptions}
              onValueChange={(next) => setIterationSelection(next ?? "all")}
            >
              <SelectTrigger
                aria-label="Loop iteration"
                className="h-8 w-44 text-xs"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {iterationOptions.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          <Tabs
            value={pane}
            onValueChange={(value: Pane) => onPaneChange(value)}
          >
            <TabsList aria-label="Step data" className="h-8">
              {(["output", "input"] as const).map((value) => (
                <TabsTrigger
                  key={value}
                  value={value}
                  className="px-3 text-xs capitalize"
                >
                  {value}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
        </div>
      </div>

      <ScrollArea className="min-h-0 flex-1">
        {errorMessage && pane === "output" && (
          <Alert
            variant="destructive"
            className="rounded-none border-x-0 border-t-0 bg-destructive/5"
          >
            <CircleAlert />
            <AlertDescription className="font-mono text-xs leading-relaxed">
              {errorMessage}
            </AlertDescription>
          </Alert>
        )}
        {active ? (
          <p className="p-4 text-sm text-muted-foreground">
            {step.status === "PENDING"
              ? "Waiting for earlier steps…"
              : "Running…"}
          </p>
        ) : data == null ? (
          <p className="p-4 text-sm text-muted-foreground">
            {(selectedIteration?.status ?? step.status) === "SKIPPED"
              ? "This step was skipped, so it has no "
              : "No "}
            {pane} recorded.
          </p>
        ) : (
          <JsonBlock value={data} />
        )}
      </ScrollArea>
    </div>
  )
}

function JsonBlock({ value }: { value: unknown }) {
  const [copied, setCopied] = useState(false)
  const text = JSON.stringify(value, null, 2)

  return (
    <div className="group relative">
      <Button
        size="icon-xs"
        variant="outline"
        aria-label="Copy JSON"
        className="absolute top-5 right-5 opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(text)
            setCopied(true)
            window.setTimeout(() => setCopied(false), 1500)
          } catch {
            toast.error("Could not copy to clipboard")
          }
        }}
      >
        {copied ? <Check className="text-success" /> : <Copy />}
      </Button>
      <pre className="m-3 rounded-2xl bg-surface p-4 font-mono text-xs leading-relaxed break-all whitespace-pre-wrap text-foreground/90">
        {text}
      </pre>
    </div>
  )
}
