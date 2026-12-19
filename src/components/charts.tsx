"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

// One series each, so one colour. Guide lines are grey and labelled where they sit.
const SERIES = "var(--primary)";
const GRID = "#e5e7eb";
const GUIDE = "#64748b";
const TARGET = "#334155";

const tick = { fontSize: 12, fill: GUIDE };
const round = (value: number) => Math.round(value * 100) / 100;

export function RunChart({
  points,
  guides,
  target,
  labels,
}: {
  points: { month: string; rate: number | null }[];
  guides: { mean: number; upper: number; lower: number } | null;
  target: number | null;
  labels: { rate: string; mean: string; upper: string; lower: string; target: string };
}) {
  const highest = Math.max(...points.map((p) => p.rate ?? 0), guides?.upper ?? 0, target ?? 0);
  const guide = (y: number, text: string, color = GUIDE, dash?: string) => (
    <ReferenceLine
      y={y}
      stroke={color}
      strokeDasharray={dash}
      label={{ value: `${text} ${round(y)}`, position: "insideTopLeft", fontSize: 11, fill: color }}
    />
  );

  return (
    <div className="h-72 w-full">
      <ResponsiveContainer>
        <LineChart data={points} margin={{ top: 12, right: 12, bottom: 0, left: -12 }}>
          <CartesianGrid stroke={GRID} vertical={false} />
          <XAxis dataKey="month" tick={tick} tickLine={false} minTickGap={16} />
          <YAxis
            tick={tick}
            tickLine={false}
            axisLine={false}
            domain={[0, Math.ceil(highest * 1.1) || 1]}
          />
          <Tooltip formatter={(value) => [round(Number(value)), labels.rate]} />
          {guides && guide(guides.upper, labels.upper, GUIDE, "4 4")}
          {guides && guide(guides.mean, labels.mean)}
          {guides && guide(guides.lower, labels.lower, GUIDE, "4 4")}
          {target !== null && guide(target, labels.target, TARGET, "1 4")}
          {/* A month with no data leaves a gap instead of dropping to zero. */}
          <Line
            type="linear"
            dataKey="rate"
            stroke={SERIES}
            strokeWidth={2}
            dot={{ r: 4, fill: SERIES }}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export function MonthBars({
  points,
  label,
}: {
  points: { month: string; count: number }[];
  label: string;
}) {
  return (
    <div className="h-56 w-full">
      <ResponsiveContainer>
        <BarChart data={points} margin={{ top: 8, right: 8, bottom: 0, left: -20 }}>
          <CartesianGrid stroke={GRID} vertical={false} />
          <XAxis dataKey="month" tick={tick} tickLine={false} />
          <YAxis tick={tick} tickLine={false} axisLine={false} allowDecimals={false} />
          <Tooltip formatter={(value) => [Number(value), label]} />
          <Bar
            dataKey="count"
            fill={SERIES}
            radius={[4, 4, 0, 0]}
            maxBarSize={40}
            isAnimationActive={false}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
