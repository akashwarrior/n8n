"use client";

import Link from "next/link";
import useSWR from "swr";
import { cn } from "@/lib/utils";
import { ViewTransition } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Activity, AlertTriangle, CheckCircle2, Timer } from "lucide-react";
import { formatDuration } from "@/lib/execution-ui";

interface AnalyticsStats {
  stats: {
    total: number;
    successCount: number;
    errorCount: number;
    avgDuration: number;
    successRate: number;
  };
}

const fetcher = (url: string) => fetch(url).then((res) => res.json());

type StatType = "executions" | "failed" | "success-rate" | "avg-runtime";

const STATS = [
  {
    id: "executions" as const,
    label: "Total Executions",
    description: "All time workflow runs",
    icon: Activity,
  },
  {
    id: "failed" as const,
    label: "Failed Executions",
    description: "Errors encountered",
    icon: AlertTriangle,
  },
  {
    id: "success-rate" as const,
    label: "Success Rate",
    description: "Completion percentage",
    icon: CheckCircle2,
  },
  {
    id: "avg-runtime" as const,
    label: "Avg. Runtime",
    description: "Per execution",
    icon: Timer,
  },
];

interface SectionCardsProps {
  activeStat?: StatType;
}

export function SectionCards({ activeStat }: SectionCardsProps) {
  const { data, isLoading } = useSWR<AnalyticsStats>("/api/analytics", fetcher);
  const stats = data?.stats;

  const values: Record<StatType, string> = {
    executions: stats ? stats.total.toLocaleString() : "0",
    failed: stats ? stats.errorCount.toLocaleString() : "0",
    "success-rate": stats ? `${stats.successRate}%` : "0%",
    "avg-runtime": stats ? formatDuration(stats.avgDuration) : "0ms",
  };

  return (
    <ViewTransition name="section-cards">
      <div className="flex gap-4 w-full overflow-x-auto items-center justify-center p-1.5">
        {STATS.map((stat) => {
          const Icon = stat.icon;
          return (
            <Link
              key={stat.id}
              href={`/analytics?stat=${stat.id}`}
              className="flex-1"
            >
              <Card
                className={cn(
                  "transition-all hover:shadow-md",
                  activeStat === stat.id && "ring-2 ring-primary",
                )}
              >
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium text-muted-foreground truncate">
                    {stat.label}
                  </CardTitle>
                  <Icon className="size-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  {isLoading ? (
                    <Skeleton className="h-8 w-20" />
                  ) : (
                    <div className="text-2xl font-bold truncate">
                      {values[stat.id]}
                    </div>
                  )}
                  <p className="text-xs text-muted-foreground mt-1 truncate">
                    {stat.description}
                  </p>
                </CardContent>
              </Card>
            </Link>
          );
        })}
      </div>
    </ViewTransition>
  );
}

export type { StatType };
