"use client";

import { Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

const CHART_TONE_COLORS = {
  1: "var(--chart-1)",
  2: "var(--chart-2)",
  3: "var(--chart-3)",
  4: "var(--chart-4)",
  5: "var(--chart-5)",
} as const;

export interface TrendChartPoint {
  date: string;
  value: number | null;
}

export interface TrendChartProps {
  data: TrendChartPoint[];
  tone?: 1 | 2 | 3 | 4 | 5;
  height?: number;
  formatValue?: (value: number) => string;
  formatDate?: (date: string) => string;
}

const DEFAULT_HEIGHT = 160;

function defaultFormatValue(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

function defaultFormatDate(date: string): string {
  const parsed = new Date(`${date}T00:00:00`);
  return Number.isNaN(parsed.getTime())
    ? date
    : parsed.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

export function TrendChart({
  data,
  tone = 1,
  height = DEFAULT_HEIGHT,
  formatValue = defaultFormatValue,
  formatDate = defaultFormatDate,
}: TrendChartProps) {
  const color = CHART_TONE_COLORS[tone];

  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={data} margin={{ top: 4, right: 8, bottom: 0, left: 0 }}>
        <XAxis
          dataKey="date"
          tickFormatter={formatDate}
          tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
          axisLine={{ stroke: "var(--border)" }}
          tickLine={false}
          minTickGap={24}
        />
        <YAxis hide domain={["auto", "auto"]} />
        <Tooltip
          formatter={(value) => (typeof value === "number" ? formatValue(value) : value)}
          labelFormatter={(label) => (typeof label === "string" ? formatDate(label) : label)}
          contentStyle={{
            backgroundColor: "var(--popover)",
            borderColor: "var(--border)",
            borderRadius: "0.75rem",
            fontSize: "0.8rem",
          }}
        />
        <Line
          type="monotone"
          dataKey="value"
          stroke={color}
          strokeWidth={2}
          dot={false}
          connectNulls
          isAnimationActive={false}
        />
      </LineChart>
    </ResponsiveContainer>
  );
}
