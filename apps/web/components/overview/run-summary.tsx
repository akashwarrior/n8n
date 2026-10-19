"use client"

import { useState } from "react"
import Link from "next/link"
import useSWR from "swr"
import { Check, ChevronRight } from "lucide-react"
import { Bar, BarChart, XAxis } from "recharts"
import { ANALYTICS_KEY, fetcher, type AnalyticsData } from "@/lib/api-client"
import { formatCount, formatDuration, formatShortDate } from "@/lib/format"
import { summarize } from "@/lib/executions"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Card } from "@/components/ui/card"
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart"
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"

const PERIODS = [7, 14, 30].map((days) => ({
  value: String(days),
  label: `${days} days`,
}))

const CHART = {
  succeeded: { label: "Succeeded", color: "var(--chart-1)" },
  other: { label: "Other", color: "var(--chart-2)" },
  failed: { label: "Failed", color: "var(--chart-3)" },
} satisfies ChartConfig

export function RunSummary() {
  const { data, error } = useSWR<AnalyticsData>(ANALYTICS_KEY, fetcher, {
    refreshInterval: 30_000,
  })
  const [period, setPeriod] = useState(7)
  if (error)
    return (
      <Alert variant="destructive">
        <AlertDescription>Run statistics are unavailable.</AlertDescription>
      </Alert>
    )
  if (!data) return <Skeleton className="h-48 rounded-3xl" />

  const days = data.dailyData.slice(-period)
  const { total, rate, failed } = summarize(days)
  const chartData = days.map((day) => ({
    date: formatShortDate(day.date),
    succeeded: day.success,
    other: day.other,
    failed: day.error,
  }))

  return (
    <>
      <Card className="grid gap-5 rounded-3xl bg-surface p-5 ring-0 sm:grid-cols-[25%_minmax(0,1fr)] sm:gap-7 sm:px-8 sm:py-6">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 sm:flex-col sm:flex-nowrap sm:items-start sm:justify-center sm:border-r">
          <span className="text-sm text-muted-foreground max-sm:hidden">
            Total runs
          </span>
          <strong className="text-3xl font-medium tracking-[-0.055em] sm:my-1 sm:text-[2.75rem] sm:leading-tight">
            {formatCount(total)}
            <span className="text-sm tracking-normal sm:hidden"> runs</span>
          </strong>
          <span className="flex items-center gap-1 text-sm text-success">
            <Check className="size-4" />
            {rate} success
          </span>
          <span className="text-sm text-muted-foreground">{failed} failed</span>
        </div>
        <div className="min-w-0">
          <div className="mb-3 flex items-center justify-between gap-3 text-sm">
            <span className="font-medium">Runs per day</span>
            <Select
              value={String(period)}
              items={PERIODS}
              onValueChange={(value) => setPeriod(Number(value))}
            >
              <SelectTrigger
                size="sm"
                className="bg-background"
                aria-label="Activity period"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent align="end">
                {PERIODS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <ChartContainer config={CHART} className="aspect-auto h-24 w-full">
            <BarChart
              data={chartData}
              barCategoryGap={4}
              margin={{ top: 0, bottom: 0 }}
            >
              <XAxis dataKey="date" hide />
              <ChartTooltip cursor={false} content={<ChartTooltipContent />} />
              <Bar
                dataKey="succeeded"
                stackId="runs"
                fill="var(--color-succeeded)"
                radius={4}
              />
              <Bar
                dataKey="other"
                stackId="runs"
                fill="var(--color-other)"
                radius={4}
              />
              <Bar
                dataKey="failed"
                stackId="runs"
                fill="var(--color-failed)"
                radius={4}
              />
            </BarChart>
          </ChartContainer>
        </div>
      </Card>
      {data.topWorkflows.length > 0 && (
        <Collapsible className="mt-4 text-sm">
          <CollapsibleTrigger className="flex items-center gap-1.5 data-panel-open:[&>svg]:rotate-90">
            <ChevronRight className="size-4 transition-transform" />
            Most active workflows · all time
          </CollapsibleTrigger>
          <CollapsibleContent>
            <p className="mt-2.5 text-muted-foreground">
              Average runtime {formatDuration(data.stats.avgDurationMs)} ·{" "}
              {formatCount(data.stats.total)} runs · {data.stats.successRate}%
              success
            </p>
            {data.topWorkflows.map((workflow) => (
              <Link
                key={workflow.id}
                href={`/workflows/${workflow.id}`}
                className="mt-2.5 flex justify-between gap-4 wrap-anywhere hover:underline"
              >
                {workflow.name}
                <span className="shrink-0 text-muted-foreground">
                  {formatCount(workflow.total)} runs · {workflow.successRate}%
                </span>
              </Link>
            ))}
          </CollapsibleContent>
        </Collapsible>
      )}
    </>
  )
}
