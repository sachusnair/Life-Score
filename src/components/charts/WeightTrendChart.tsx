"use client";

import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { format } from "date-fns";

interface WeightTrendChartProps {
  data: Array<{ date: string; weight: number }>;
  height?: number;
}

export function WeightTrendChart({ data, height = 220 }: WeightTrendChartProps) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={data} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
        <defs>
          <linearGradient id="weightFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#22a571" stopOpacity={0.25} />
            <stop offset="100%" stopColor="#22a571" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke="currentColor" opacity={0.08} />
        <XAxis
          dataKey="date"
          tickFormatter={(d: string) => format(new Date(d), "d MMM")}
          tick={{ fontSize: 11 }}
          stroke="currentColor"
          opacity={0.5}
        />
        <YAxis domain={["dataMin - 1", "dataMax + 1"]} tick={{ fontSize: 11 }} stroke="currentColor" opacity={0.5} />
        <Tooltip
          formatter={(value: number) => [`${value} kg`, "Weight"]}
          labelFormatter={(d: string) => format(new Date(d), "d MMM yyyy")}
          contentStyle={{ borderRadius: 12, border: "1px solid rgba(0,0,0,0.08)" }}
        />
        <Area
          type="monotone"
          dataKey="weight"
          stroke="#22a571"
          strokeWidth={2.5}
          fill="url(#weightFill)"
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}
