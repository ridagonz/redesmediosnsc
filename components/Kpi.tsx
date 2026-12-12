import { delta, n, pct } from "@/lib/format";

export default function Kpi({
  label,
  value,
  prev,
  kind = "number",
  hint,
}: {
  label: string;
  value: number;
  prev?: number | null;
  kind?: "number" | "pct";
  hint?: string;
}) {
  const d = prev != null ? (kind === "pct" ? (prev ? value - prev : null) : delta(value, prev)) : null;
  return (
    <div className="card kpi">
      <div className="label">{label}</div>
      <div className="value">{kind === "pct" ? pct(value, 2) : n(value)}</div>
      <div className="sub">
        {d != null ? (
          <span className={d >= 0 ? "up" : "down"}>
            {d >= 0 ? "▲" : "▼"} {kind === "pct" ? `${(d * 100).toFixed(2)} pp` : pct(Math.abs(d))} vs mes anterior
          </span>
        ) : (
          hint ?? " "
        )}
      </div>
    </div>
  );
}
