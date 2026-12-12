"use client";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

const MONTHS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
const fmt = (v: number) =>
  Math.abs(v) >= 1e6 ? `${(v / 1e6).toFixed(1)} M` : Math.abs(v) >= 1e3 ? `${(v / 1e3).toFixed(0)} mil` : `${Math.round(v)}`;
const dayLbl = (d: string) => {
  const [, m, day] = d.split("-").map(Number);
  return `${day} ${MONTHS[m - 1]}`;
};
const monthLbl = (d: string) => {
  const [y, m] = d.split("-").map(Number);
  return `${MONTHS[m - 1]} ${String(y).slice(2)}`;
};

export interface Series {
  key: string;
  name: string;
  color: string;
}

const axis = { fontSize: 11, fill: "#64748b" };
const tip = {
  contentStyle: { borderRadius: 8, border: "1px solid #e2e8f0", fontSize: 12 },
  formatter: (v: unknown) => (typeof v === "number" ? v.toLocaleString("es-CO") : String(v)),
};

export function TrendChart({
  data,
  x,
  series,
  height = 280,
  stacked = false,
  xKind = "day",
}: {
  data: Record<string, unknown>[];
  x: string;
  series: Series[];
  height?: number;
  stacked?: boolean;
  xKind?: "day" | "month";
}) {
  const tick = xKind === "month" ? monthLbl : dayLbl;
  return (
    <ResponsiveContainer width="100%" height={height} initialDimension={{ width: 560, height }}>
      {stacked ? (
        <AreaChart data={data} margin={{ top: 6, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid stroke="#eef2f6" vertical={false} />
          <XAxis dataKey={x} tick={axis} tickFormatter={tick} minTickGap={24} />
          <YAxis tick={axis} tickFormatter={fmt} width={52} />
          <Tooltip {...tip} labelFormatter={(l) => tick(String(l))} />
          <Legend wrapperStyle={{ fontSize: 12 }} />
          {series.map((s) => (
            <Area isAnimationActive={false} key={s.key} type="monotone" dataKey={s.key} name={s.name} stackId="1" stroke={s.color} fill={s.color} fillOpacity={0.75} />
          ))}
        </AreaChart>
      ) : (
        <LineChart data={data} margin={{ top: 6, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid stroke="#eef2f6" vertical={false} />
          <XAxis dataKey={x} tick={axis} tickFormatter={tick} minTickGap={24} />
          <YAxis tick={axis} tickFormatter={fmt} width={52} />
          <Tooltip {...tip} labelFormatter={(l) => tick(String(l))} />
          <Legend wrapperStyle={{ fontSize: 12 }} />
          {series.map((s) => (
            <Line isAnimationActive={false} key={s.key} type="monotone" dataKey={s.key} name={s.name} stroke={s.color} strokeWidth={2} dot={false} />
          ))}
        </LineChart>
      )}
    </ResponsiveContainer>
  );
}

export function Bars({
  data,
  x,
  series,
  height = 260,
  stacked = false,
  xKind,
}: {
  data: Record<string, unknown>[];
  x: string;
  series: Series[];
  height?: number;
  stacked?: boolean;
  xKind?: "month";
}) {
  return (
    <ResponsiveContainer width="100%" height={height} initialDimension={{ width: 560, height }}>
      <BarChart data={data} margin={{ top: 6, right: 8, left: 0, bottom: 0 }}>
        <CartesianGrid stroke="#eef2f6" vertical={false} />
        <XAxis dataKey={x} tick={axis} tickFormatter={xKind === "month" ? monthLbl : undefined} interval={0} />
        <YAxis tick={axis} tickFormatter={fmt} width={52} />
        <Tooltip {...tip} labelFormatter={(l) => (xKind === "month" ? monthLbl(String(l)) : String(l))} />
        {series.length > 1 && <Legend wrapperStyle={{ fontSize: 12 }} />}
        {series.map((s) => (
          <Bar isAnimationActive={false} key={s.key} dataKey={s.key} name={s.name} fill={s.color} stackId={stacked ? "1" : undefined} radius={stacked ? 0 : [4, 4, 0, 0]} />
        ))}
      </BarChart>
    </ResponsiveContainer>
  );
}
