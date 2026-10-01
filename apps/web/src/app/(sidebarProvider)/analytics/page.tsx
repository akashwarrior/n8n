"use client";

import useSWR from "swr";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Skeleton } from "@/components/ui/skeleton";
import { SiteHeader } from "@/components/site-header";
import { SectionCards, type StatType } from "@/components/section-cards";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import {
  AreaChartComponent,
  PieChartComponent,
  type ChartFilter,
} from "@/components/ui/chart";
import { STATUS_COLORS } from "@/lib/execution-ui";
import { TrendingUp, PieChart, Trophy, BarChart3 } from "lucide-react";
import { ViewTransition } from "react";

interface AnalyticsData {
  stats: {
    successCount: number;
    errorCount: number;
    pendingCount: number;
    cancelledCount: number;
  };
  dailyData: { date: string; success: number; error: number; other: number }[];
  topWorkflows: {
    id: string;
    name: string;
    total: number;
    successRate: number;
  }[];
}

const fetcher = (url: string) => fetch(url).then((res) => res.json());

function getChartFilter(stat: StatType | null): ChartFilter {
  switch (stat) {
    case "failed":
      return "error";
    case "success-rate":
      return "success";
    default:
      return "all";
  }
}

function getChartTitle(stat: StatType | null): string {
  switch (stat) {
    case "failed":
      return "Failed Executions";
    case "success-rate":
      return "Successful Executions";
    default:
      return "Executions Over Time";
  }
}

export default function AnalyticsPage() {
  const searchParams = useSearchParams();
  const activeStat = searchParams.get("stat") as StatType | null;
  const { data, isLoading } = useSWR<AnalyticsData>("/api/analytics", fetcher);

  const chartFilter = getChartFilter(activeStat);
  const chartTitle = getChartTitle(activeStat);

  const pieData = data?.stats
    ? [
        {
          name: "Success",
          value: data.stats.successCount,
          color: STATUS_COLORS.SUCCESS,
        },
        {
          name: "Error",
          value: data.stats.errorCount,
          color: STATUS_COLORS.ERROR,
        },
        {
          name: "Pending",
          value: data.stats.pendingCount,
          color: STATUS_COLORS.PENDING,
        },
        {
          name: "Cancelled",
          value: data.stats.cancelledCount,
          color: STATUS_COLORS.CANCELLED,
        },
      ].filter((d) => d.value > 0)
    : [];

  const hasChartData = data?.dailyData?.some(
    (d) => d.success > 0 || d.error > 0 || d.other > 0,
  );

  return (
    <div className="flex flex-col gap-6 p-6 lg:p-10 w-full max-w-7xl">
      <SiteHeader
        title="Analytics"
        description="Execution statistics and performance insights"
      />

      <SectionCards activeStat={activeStat ?? undefined} />

      <ViewTransition name="section-project">
        <div className="grid gap-6 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardHeader className="pb-2">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-lg bg-blue-500/10">
                  <TrendingUp className="size-4 text-blue-500" />
                </div>
                <div>
                  <CardTitle className="text-base">{chartTitle}</CardTitle>
                  <CardDescription className="text-xs">
                    Last 30 days
                  </CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <Skeleton className="h-[280px] w-full rounded-lg" />
              ) : hasChartData ? (
                <AreaChartComponent
                  data={data!.dailyData}
                  className="h-[280px]"
                  filter={chartFilter}
                />
              ) : (
                <div className="flex h-[280px] flex-col items-center justify-center gap-3 rounded-lg border-2 border-dashed text-muted-foreground">
                  <BarChart3 className="size-10 opacity-50" />
                  <div className="text-center">
                    <p className="text-sm font-medium">No execution data yet</p>
                    <p className="text-xs">Run some workflows to see trends</p>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-lg bg-purple-500/10">
                  <PieChart className="size-4 text-purple-500" />
                </div>
                <div>
                  <CardTitle className="text-base">
                    Status Distribution
                  </CardTitle>
                  <CardDescription className="text-xs">
                    All executions
                  </CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <Skeleton className="h-[280px] w-full rounded-lg" />
              ) : pieData.length > 0 ? (
                <PieChartComponent data={pieData} className="h-[280px]" />
              ) : (
                <div className="flex h-[280px] flex-col items-center justify-center gap-3 rounded-lg border-2 border-dashed text-muted-foreground">
                  <PieChart className="size-10 opacity-50" />
                  <div className="text-center">
                    <p className="text-sm font-medium">No executions yet</p>
                    <p className="text-xs">Start running workflows</p>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </ViewTransition>

      <Card>
        <CardHeader className="pb-4">
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-lg bg-amber-500/10">
              <Trophy className="size-4 text-amber-500" />
            </div>
            <div>
              <CardTitle className="text-base">Top Workflows</CardTitle>
              <CardDescription className="text-xs">
                Most executed workflows
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="pt-0">
          {isLoading ? (
            <div className="space-y-3">
              {Array.from({ length: 3 }).map((_, i) => (
                <Skeleton key={i} className="h-10 w-full rounded-lg" />
              ))}
            </div>
          ) : data?.topWorkflows && data.topWorkflows.length > 0 ? (
            <div className="rounded-lg border">
              <table className="w-full">
                <thead>
                  <tr className="border-b bg-muted/50">
                    <th className="py-2.5 px-4 text-left text-xs font-medium text-muted-foreground w-12">
                      #
                    </th>
                    <th className="py-2.5 px-4 text-left text-xs font-medium text-muted-foreground">
                      Workflow
                    </th>
                    <th className="py-2.5 px-4 text-right text-xs font-medium text-muted-foreground w-24">
                      Executions
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {data.topWorkflows.map((wf, i) => (
                    <tr
                      key={wf.id}
                      className="border-b last:border-0 hover:bg-accent/50 transition-colors"
                    >
                      <td className="py-3 px-4 text-sm text-muted-foreground">
                        {i + 1}
                      </td>
                      <td className="py-3 px-4">
                        <Link
                          href={`/workflows/${wf.id}`}
                          className="text-sm font-medium hover:text-primary hover:underline"
                        >
                          {wf.name}
                        </Link>
                      </td>
                      <td className="py-3 px-4 text-right text-sm tabular-nums">
                        {wf.total.toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="flex h-32 flex-col items-center justify-center gap-3 rounded-lg border-2 border-dashed text-muted-foreground">
              <Trophy className="size-10 opacity-50" />
              <div className="text-center">
                <p className="text-sm font-medium">No workflows executed</p>
                <p className="text-xs">Run workflows to see rankings</p>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
