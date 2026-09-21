"use client";

import { cn } from "@/lib/utils";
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

const STATUS_COLORS = {
  SUCCESS: "#10b981",
  ERROR: "#ef4444",
  PENDING: "#f59e0b",
  RUNNING: "#3b82f6",
  CANCELLED: "#6b7280",
} as const;

interface ChartContainerProps {
  children: React.ReactNode;
  className?: string;
}

function ChartContainer({ children, className }: ChartContainerProps) {
  return (
    <div className={cn("h-[300px] w-full", className)}>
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

function AreaChartComponent({
  data,
  className,
  filter = "all",
}: AreaChartProps) {
  const showSuccess = filter === "all" || filter === "success";
  const showError = filter === "all" || filter === "error";
  const showOther = filter === "other";

  return (
    <ChartContainer className={className}>
      <RechartsAreaChart
        data={data}
        margin={{ top: 10, right: 10, left: 0, bottom: 0 }}
      >
        <defs>
          <linearGradient id="successGradient" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
            <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
          </linearGradient>
          <linearGradient id="errorGradient" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="#ef4444" stopOpacity={0.3} />
            <stop offset="95%" stopColor="#ef4444" stopOpacity={0} />
          </linearGradient>
          <linearGradient id="otherGradient" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.3} />
            <stop offset="95%" stopColor="#f59e0b" stopOpacity={0} />
          </linearGradient>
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
          tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }}
          tickLine={false}
          axisLine={false}
        />
        <YAxis
          tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }}
          tickLine={false}
          axisLine={false}
          allowDecimals={false}
        />
        <Tooltip
          contentStyle={{
            backgroundColor: "hsl(var(--card))",
            border: "1px solid hsl(var(--border))",
            borderRadius: "8px",
            fontSize: "12px",
          }}
          labelFormatter={(v) =>
            new Date(v).toLocaleDateString("en", {
              weekday: "short",
              month: "short",
              day: "numeric",
            })
          }
        />
        {showSuccess && (
          <Area
            type="monotone"
            dataKey="success"
            name="Successful"
            stroke="#10b981"
            fill="url(#successGradient)"
            strokeWidth={2}
          />
        )}
        {showError && (
          <Area
            type="monotone"
            dataKey="error"
            name="Failed"
            stroke="#ef4444"
            fill="url(#errorGradient)"
            strokeWidth={2}
          />
        )}
        {showOther && (
          <Area
            type="monotone"
            dataKey="other"
            name="Other"
            stroke="#f59e0b"
            fill="url(#otherGradient)"
            strokeWidth={2}
          />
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
          contentStyle={{
            backgroundColor: "hsl(var(--card))",
            border: "1px solid hsl(var(--border))",
            borderRadius: "8px",
            fontSize: "12px",
          }}
        />
        <Legend
          verticalAlign="bottom"
          formatter={(value, entry, index) => (
            <span
              className={cn(
                "text-xs",
                activeIndex !== undefined && activeIndex !== index
                  ? "text-muted-foreground"
                  : "text-foreground font-medium",
              )}
            >
              {value}
            </span>
          )}
        />
      </RechartsPieChart>
    </ChartContainer>
  );
}

export { AreaChartComponent, PieChartComponent, STATUS_COLORS };
export type { ChartFilter };
