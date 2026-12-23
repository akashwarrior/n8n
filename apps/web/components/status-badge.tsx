import type { ExecutionStatus } from "@n8n/db"
import { Badge } from "@/components/ui/badge"
import { Spinner } from "@/components/ui/spinner"
import { getStatusMeta, isActiveStatus } from "@/lib/executions"
import { cn } from "@/lib/utils"

type StatusProps = { status: ExecutionStatus | string; className?: string }

export function StatusBadge({ status, className }: StatusProps) {
  return (
    <Badge variant="outline" className={cn("gap-1.5 font-normal", className)}>
      {status === "RUNNING" ? (
        <Spinner className="size-3 text-info" />
      ) : (
        <StatusDot status={status} className="size-1.5" />
      )}
      {getStatusMeta(status).label}
    </Badge>
  )
}

export function StatusDot({ status, className }: StatusProps) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "size-2 shrink-0 rounded-full",
        getStatusMeta(status).dot,
        isActiveStatus(status) && "animate-pulse",
        className
      )}
    />
  )
}
