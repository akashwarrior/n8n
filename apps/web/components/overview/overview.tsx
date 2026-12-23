"use client"

import { useSyncExternalStore } from "react"
import Link from "next/link"
import useSWR from "swr"
import { ArrowUpRight, Check, CircleAlert, Workflow, Zap } from "lucide-react"
import {
  ANALYTICS_KEY,
  fetcher,
  RECENT_WORKFLOWS_KEY,
  type AnalyticsData,
  type ExecutionItem,
  type WorkflowItem,
} from "@/lib/api-client"
import { isActiveStatus, summarize } from "@/lib/executions"
import { formatCount } from "@/lib/format"
import type { Page } from "@/lib/pagination"
import { cn } from "@/lib/utils"
import { StepIcons } from "@/components/action-icon"
import { ParadeArt } from "@/components/illustrations/scenes"
import { PageBreadcrumb, SectionHeader } from "@/components/page-header"
import { RunRows } from "@/components/resources/runs-table"
import { CreateButton } from "@/components/shell/create-button"
import {
  Card,
  CardAction,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty"
import { Skeleton } from "@/components/ui/skeleton"

const CARD_TINTS = ["bg-tint-lavender", "bg-tint-pink", "bg-tint-green"]

function subscribe(callback: () => void) {
  const timer = setInterval(callback, 60_000)
  return () => clearInterval(timer)
}

function greeting() {
  const hour = new Date().getHours()
  return hour < 12
    ? "Good morning"
    : hour < 18
      ? "Good afternoon"
      : "Good evening"
}

export function Overview({ name }: { name: string }) {
  const hello = useSyncExternalStore(subscribe, greeting, () => "Hello")
  const { data, error } = useSWR<AnalyticsData>(ANALYTICS_KEY, fetcher, {
    refreshInterval: 30_000,
  })
  const recent = useSWR<Page<WorkflowItem>>(RECENT_WORKFLOWS_KEY, fetcher)
  const runs = useSWR<Page<ExecutionItem>>(
    "/api/executions?limit=5&sort=startedAt&order=desc",
    fetcher,
    {
      refreshInterval: (latest) =>
        latest?.items.some((run) => isActiveStatus(run.status))
          ? 2_500
          : 30_000,
    }
  )
  const stats = data && summarize(data.dailyData.slice(-7))
  const numbers = [
    {
      icon: Zap,
      label: "Total runs",
      value: stats && formatCount(stats.total),
    },
    { icon: Check, label: "Success rate", value: stats?.rate },
    {
      icon: CircleAlert,
      label: "Failed runs",
      value: stats && formatCount(stats.failed),
    },
    {
      icon: Workflow,
      label: "Active workflows",
      value:
        data && `${data.stats.activeWorkflows}/${data.stats.totalWorkflows}`,
    },
  ]

  return (
    <div className="relative">
      <div className="flex items-center justify-between gap-3 max-sm:absolute max-sm:top-0 max-sm:right-0">
        <PageBreadcrumb label="Overview" className="max-sm:hidden" />
        <CreateButton />
      </div>
      <header className="mt-8 mb-6 flex items-end justify-between gap-5 max-sm:flex-col-reverse max-sm:items-start">
        <div>
          <h1 className="text-display">
            {hello}, <em>{name}.</em>
          </h1>
          <p className="mt-3 text-muted-foreground sm:text-base">
            Here’s how your workflows ran over the last 7 days.
          </p>
        </div>
        <ParadeArt className="w-[32%] max-w-82 max-sm:w-2/5" />
      </header>

      {error ? (
        <p role="alert" className="text-destructive">
          Could not load your weekly summary.
        </p>
      ) : (
        <dl className="grid grid-cols-2 gap-y-4 border-y py-4 sm:grid-cols-4 sm:py-6">
          {numbers.map(({ icon: Icon, label, value }) => (
            <div
              key={label}
              className="not-first:sm:border-l not-first:sm:pl-[12%] lg:not-first:sm:pl-[17%]"
            >
              <dt className="flex items-center gap-1.5 text-sm text-muted-foreground">
                <Icon className="size-4 max-lg:hidden max-sm:block" />
                {label}
              </dt>
              <dd className="mt-1 text-[clamp(1.6rem,2.65vw,2.8rem)] leading-tight font-medium tracking-[-0.055em] sm:mt-2.5">
                {value ?? "—"}
              </dd>
            </div>
          ))}
        </dl>
      )}

      {recent.error ? (
        <p role="alert" className="mt-10 text-destructive">
          Failed to load workflows.
        </p>
      ) : !recent.data ? (
        <Skeleton className="mt-10 h-36 rounded-3xl" />
      ) : recent.data.items.length ? (
        <>
          <SectionHeader title="Pick up where you left off" href="/workflows" />
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 lg:gap-4">
            {recent.data.items.slice(0, 3).map((workflow, i) => (
              <Card
                key={workflow.id}
                className={cn(
                  "relative rounded-3xl p-[clamp(1rem,1.7vw,1.6rem)] text-tint-foreground ring-0 transition-transform hover:-translate-y-0.5",
                  CARD_TINTS[i]
                )}
              >
                <CardHeader className="gap-2 px-0">
                  <CardDescription className="text-tint-foreground">
                    {workflow.project?.name}
                  </CardDescription>
                  <CardAction>
                    <ArrowUpRight className="size-4.5" />
                  </CardAction>
                  <CardTitle className="text-[clamp(1.1rem,1.55vw,1.6rem)] leading-tight font-medium tracking-[-0.04em] wrap-anywhere">
                    <Link
                      href={`/workflows/${workflow.id}`}
                      className="after:absolute after:inset-0"
                    >
                      {workflow.name}
                    </Link>
                  </CardTitle>
                </CardHeader>
                <CardFooter className="mt-auto px-0">
                  <StepIcons steps={workflow.steps} />
                </CardFooter>
              </Card>
            ))}
          </div>
        </>
      ) : (
        <Empty className="mt-10 rounded-3xl bg-surface">
          <EmptyHeader>
            <EmptyTitle className="text-title">
              Build your first workflow
            </EmptyTitle>
            <EmptyDescription>
              Choose a trigger, connect your steps and run them in the editor.
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <CreateButton />
          </EmptyContent>
        </Empty>
      )}

      <SectionHeader title="Recent runs" href="/runs" />
      {runs.error ? (
        <p role="alert" className="text-destructive">
          Could not load recent runs.
        </p>
      ) : !runs.data ? (
        <Skeleton className="h-28 rounded-3xl" />
      ) : runs.data.items.length ? (
        <RunRows runs={runs.data.items} />
      ) : (
        <p className="text-muted-foreground">
          Your first run will appear here.
        </p>
      )}
    </div>
  )
}
