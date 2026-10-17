import {
  CircleHelp,
  Clock,
  GitBranch,
  Globe,
  KeyRound,
  Mail,
  MousePointerClick,
  Repeat,
  Reply,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Split,
  Timer,
  Webhook,
  type LucideIcon,
} from "lucide-react"
import type { ProviderId } from "@n8n/actions"
import type { WorkflowStep } from "@/lib/api-client"
import { cn } from "@/lib/utils"

type StepStyle = { icon: LucideIcon; tint: string }

// Every step type keeps one pastel across nodes, menus, lists and the inspector.
const STYLES: Record<ProviderId, Record<string, StepStyle>> = {
  trigger: {
    default: { icon: MousePointerClick, tint: "bg-tint-pink" },
    manual: { icon: MousePointerClick, tint: "bg-tint-pink" },
    schedule: { icon: Clock, tint: "bg-tint-lavender" },
    webhook: { icon: Webhook, tint: "bg-tint-green" },
  },
  system: {
    default: { icon: Globe, tint: "bg-tint-blue" },
    "http-request": { icon: Globe, tint: "bg-tint-blue" },
    condition: { icon: GitBranch, tint: "bg-tint-green" },
    switch: { icon: Split, tint: "bg-tint-peach" },
    transform: { icon: SlidersHorizontal, tint: "bg-tint-lilac" },
    loop: { icon: Repeat, tint: "bg-tint-lavender" },
    delay: { icon: Timer, tint: "bg-tint-peach" },
    "respond-webhook": { icon: Reply, tint: "bg-tint-blue" },
  },
  ai: {
    default: { icon: Sparkles, tint: "bg-tint-lavender" },
    generate: { icon: Sparkles, tint: "bg-tint-lavender" },
  },
  resend: {
    default: { icon: Mail, tint: "bg-tint-pink" },
    "send-email": { icon: Mail, tint: "bg-tint-pink" },
  },
  http: {
    default: { icon: KeyRound, tint: "bg-tint-blue" },
  },
  webhook: {
    default: { icon: ShieldCheck, tint: "bg-tint-green" },
  },
}

const UNKNOWN: StepStyle = { icon: CircleHelp, tint: "bg-muted" }

export function stepStyle(provider?: string, actionId = ""): StepStyle {
  const group = provider ? STYLES[provider as ProviderId] : undefined
  return group?.[actionId] ?? group?.default ?? UNKNOWN
}

type ActionIconProps = {
  provider?: ProviderId | string
  actionId?: string
  className?: string
}

/** Bare glyph, for menus and dense lists. */
export function ActionIcon({ provider, actionId, className }: ActionIconProps) {
  const { icon: Icon } = stepStyle(provider, actionId)
  return (
    <Icon strokeWidth={1.75} className={cn("size-4 shrink-0", className)} />
  )
}

/** Tinted tile, the visual identity of a step type. */
export function ActionTile({
  provider,
  actionId,
  size = "default",
  className,
}: ActionIconProps & { size?: "sm" | "default" | "lg" }) {
  const { icon: Icon, tint } = stepStyle(provider, actionId)
  return (
    <span
      className={cn(
        "grid shrink-0 place-items-center text-tint-foreground",
        tint,
        size === "sm" && "size-6 rounded-md [&>svg]:size-3.5",
        size === "default" && "size-8 rounded-[10px] [&>svg]:size-4",
        size === "lg" && "size-11 rounded-2xl [&>svg]:size-5",
        className
      )}
    >
      <Icon strokeWidth={1.75} />
    </span>
  )
}

/** A short chain of step icons, e.g. on workflow cards. */
export function StepIcons({
  steps = [],
  className,
}: {
  steps?: WorkflowStep[]
  className?: string
}) {
  return (
    <span
      aria-label={`${steps.length} ${steps.length === 1 ? "step" : "steps"}`}
      className={cn("flex items-center gap-3", className)}
    >
      {!steps.length && <span className="text-xs">No steps yet</span>}
      {steps.slice(0, 4).map((step, i) => (
        <span
          key={i}
          title={step.actionId ?? step.provider}
          className="relative grid size-8 place-items-center rounded-[10px] bg-tint-surface text-tint-foreground not-first:before:absolute not-first:before:right-full not-first:before:w-3 not-first:before:border-t-[1.5px] not-first:before:border-current not-first:before:opacity-40"
        >
          <ActionIcon {...step} />
        </span>
      ))}
      {steps.length > 4 && <span className="text-xs">+{steps.length - 4}</span>}
    </span>
  )
}
