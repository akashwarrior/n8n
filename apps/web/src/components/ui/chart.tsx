"use client";

import { cn } from "@/lib/utils";
import { STATUS_COLORS } from "@/lib/execution-ui";
import {
  AreaChart as RechartsAreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart as RechartsPieChart,
  Pie,
  Cell,
  Legend,
} from "recharts";

interface ChartContainerProps {
  children: React.ReactNode;
  className?: string;
}

function ChartContainer({ children, className }: ChartContainerProps) {
  return (
    <div
      className={cn(
        "h-[300px] w-full outline-none! **:outline-none",
        className,
      )}
    >
      <ResponsiveContainer width="100%" height="100%">
        {children as React.ReactElement}
      </ResponsiveContainer>
    </div>
  );
}

type ChartFilter = "all" | "success" | "error" | "other";

interface AreaChartProps {
  data: { date: string; success: number; error: number; other: number }[];
  className?: string;
  filter?: ChartFilter;
}

const AREA_CONFIG = [
  {
    key: "success" as const,
    label: "Successful",
    gradientId: "successGradient",
    color: STATUS_COLORS.SUCCESS,
    visible: (f: ChartFilter) => f === "all" || f === "success",
  },
  {
    key: "error" as const,
    label: "Failed",
    gradientId: "errorGradient",
    color: STATUS_COLORS.ERROR,
    visible: (f: ChartFilter) => f === "all" || f === "error",
  },
  {
    key: "other" as const,
    label: "Other",
    gradientId: "otherGradient",
    color: STATUS_COLORS.PENDING,
    visible: (f: ChartFilter) => f === "other",
  },
] as const;

const TOOLTIP_STYLE = {
  backgroundColor: "var(--card)",
  border: "1px solid var(--border)",
  borderRadius: "8px",
  fontSize: "12px",
} as const;

function AreaChartComponent({
  data,
  className,
  filter = "all",
}: AreaChartProps) {
  return (
    <ChartContainer className={className}>
      <RechartsAreaChart
        data={data}
        margin={{ top: 10, right: 10, left: 0, bottom: 0 }}
      >
        <defs>
          {AREA_CONFIG.map(({ gradientId, color }) => (
            <linearGradient key={gradientId} id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor={color} stopOpacity={0.3} />
              <stop offset="95%" stopColor={color} stopOpacity={0} />
            </linearGradient>
          ))}
        </defs>
        <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
        <XAxis
          dataKey="date"
          tickFormatter={(v) =>
            new Date(v).toLocaleDateString("en", {
              month: "short",
              day: "numeric",
            })
          }
          tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
          tickLine={false}
          axisLine={false}
        />
        <YAxis
          tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
          tickLine={false}
          axisLine={false}
          allowDecimals={false}
        />
        <Tooltip
          contentStyle={TOOLTIP_STYLE}
          labelFormatter={(v) =>
            new Date(v).toLocaleDateString("en", {
              weekday: "short",
              month: "short",
              day: "numeric",
            })
          }
        />
        {AREA_CONFIG.filter(({ visible }) => visible(filter)).map(
          ({ key, label, gradientId, color }) => (
            <Area
              key={key}
              type="monotone"
              dataKey={key}
              name={label}
              stroke={color}
              fill={`url(#${gradientId})`}
              strokeWidth={2}
            />
          ),
        )}
      </RechartsAreaChart>
    </ChartContainer>
  );
}

interface PieChartProps {
  data: { name: string; value: number; color: string }[];
  className?: string;
  activeIndex?: number;
}

function PieChartComponent({ data, className, activeIndex }: PieChartProps) {
  return (
    <ChartContainer className={className}>
      <RechartsPieChart>
        <Pie
          data={data}
          cx="50%"
          cy="50%"
          innerRadius={60}
          outerRadius={90}
          paddingAngle={2}
          dataKey="value"
          strokeWidth={0}
        >
          {data.map((entry, index) => (
            <Cell
              key={`cell-${index}`}
              fill={entry.color}
              opacity={
                activeIndex !== undefined && activeIndex !== index ? 0.3 : 1
              }
              stroke={activeIndex === index ? entry.color : "none"}
              strokeWidth={activeIndex === index ? 3 : 0}
            />
          ))}
        </Pie>
        <Tooltip
          contentStyle={TOOLTIP_STYLE}
          itemStyle={{
            color: "var(--foreground)",
          }}
        />
        <Legend
          verticalAlign="bottom"
          formatter={(value) => (
            <span className="text-xs text-foreground">{value}</span>
          )}
        />
      </RechartsPieChart>
    </ChartContainer>
  );
}

export { AreaChartComponent, PieChartComponent };
export type { ChartFilter };
export { STATUS_COLORS } from "@/lib/execution-ui";
