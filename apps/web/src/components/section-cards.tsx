"use client";

import Link from "next/link";
import useSWR from "swr";
import { cn } from "@/lib/utils";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Activity, AlertTriangle, CheckCircle2, Clock } from "lucide-react";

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

function formatDuration(ms: number) {
  if (ms < 1000) return `${ms}ms`;
  if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
  return `${(ms / 60000).toFixed(1)}m`;
}

type StatType = "executions" | "failed" | "success-rate" | "avg-runtime";

const STAT_CONFIG = {
  executions: {
    icon: Activity,
    label: "Total Executions",
    color: "text-blue-500",
    bgColor: "bg-blue-500/10",
  },
  failed: {
    icon: AlertTriangle,
    label: "Failed",
    color: "text-red-500",
    bgColor: "bg-red-500/10",
  },
  "success-rate": {
    icon: CheckCircle2,
    label: "Success Rate",
    color: "text-emerald-500",
    bgColor: "bg-emerald-500/10",
  },
  "avg-runtime": {
    icon: Clock,
    label: "Avg Runtime",
    color: "text-amber-500",
    bgColor: "bg-amber-500/10",
  },
} as const;

function StatCard({
  id,
  value,
  subtitle,
  isLoading,
  isActive,
}: {
  id: StatType;
  value: string;
  subtitle: string;
  isLoading?: boolean;
  isActive?: boolean;
}) {
  const config = STAT_CONFIG[id];
  const Icon = config.icon;

  return (
    <Link href={`/analytics?stat=${id}`} className="flex-1 min-w-[160px]">
      <Card
        className={cn(
          "group relative h-full overflow-hidden transition-all duration-200",
          "hover:shadow-md hover:border-primary/30",
          isActive && "border-primary ring-2 ring-primary/20 shadow-md",
        )}
      >
        <CardContent className="p-4">
          <div className="flex items-start justify-between">
            <div className="flex-1">
              <p className="text-xs font-medium text-muted-foreground mb-1">
                {config.label}
              </p>
              {isLoading ? (
                <Skeleton className="h-8 w-20" />
              ) : (
                <p
                  className={cn(
                    "text-2xl font-bold tabular-nums",
                    value === "--" && "text-muted-foreground",
                  )}
                >
                  {value}
                </p>
              )}
              <p className="text-[10px] text-muted-foreground mt-1">
                {subtitle}
              </p>
            </div>
            <div className={cn("p-2 rounded-lg", config.bgColor)}>
              <Icon className={cn("size-4", config.color)} />
            </div>
          </div>
        </CardContent>
      </Card>
    </Link>
  );
}

interface SectionCardsProps {
  activeStat?: StatType;
}

export function SectionCards({ activeStat }: SectionCardsProps) {
  const { data, isLoading } = useSWR<AnalyticsStats>("/api/analytics", fetcher);

  const stats = data?.stats;

  return (
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4 w-full">
      <StatCard
        id="executions"
        value={stats ? stats.total.toLocaleString() : "--"}
        subtitle="All time"
        isLoading={isLoading}
        isActive={activeStat === "executions"}
      />
      <StatCard
        id="failed"
        value={stats ? stats.errorCount.toLocaleString() : "--"}
        subtitle="All time"
        isLoading={isLoading}
        isActive={activeStat === "failed"}
      />
      <StatCard
        id="success-rate"
        value={stats ? `${stats.successRate}%` : "--"}
        subtitle="All time"
        isLoading={isLoading}
        isActive={activeStat === "success-rate"}
      />
      <StatCard
        id="avg-runtime"
        value={stats ? formatDuration(stats.avgDuration) : "--"}
        subtitle="Per execution"
        isLoading={isLoading}
        isActive={activeStat === "avg-runtime"}
      />
    </div>
  );
}

export type { StatType };
