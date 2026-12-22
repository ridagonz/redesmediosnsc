"use client";
import { useState } from "react";
/** Una sola serie: barras de un color, valor al pasar o enfocar y tabla equivalente. */
export function VisitsChart({ days }: { days: { day: string; label: string; views: number }[] }) {
  const [at, setAt] = useState<number | null>(null);
  const max = Math.max(1, ...days.map((d) => d.views)), n = (v: number) => v.toLocaleString("es-CO");
  const cur = at === null ? null : days[at];
  return (
    <div>
      <p className="h-6 text-[0.9375rem]" aria-live="polite">{cur ? <><strong className="tabular-nums">{n(cur.views)}</strong> visitas el {cur.label}</> : <span className="text-gris">Máximo diario: {n(max === 1 && !days.some((d) => d.views) ? 0 : max)}</span>}</p>
      <div className="mt-2 flex h-36 items-stretch gap-0.5 border-b border-black/45" onPointerLeave={() => setAt(null)}>{days.map((d, i) => (
        <button key={d.day} type="button" aria-label={`${d.label}: ${n(d.views)} visitas`} onPointerEnter={() => setAt(i)} onFocus={() => setAt(i)} onBlur={() => setAt(null)} className="flex flex-1 items-end justify-center">
          <span className={`w-full max-w-6 rounded-t-[4px] ${at === i ? "bg-rojo" : "bg-black"}`} style={{ height: d.views ? `max(3px, ${(d.views / max) * 100}%)` : 0 }} /></button>))}</div>
      <div className="mt-1.5 flex justify-between text-sm text-gris"><span>{days[0].label}</span><span>{days.at(-1)!.label}</span></div>
      <details className="mt-3 text-sm"><summary className="font-semibold">Ver como tabla</summary><table className="mt-2 w-full tabular-nums"><thead><tr className="text-left"><th>Día</th><th className="text-right">Visitas</th></tr></thead><tbody>{days.map((d) => <tr key={d.day} className="border-t border-linea"><td className="py-1">{d.label}</td><td className="text-right">{n(d.views)}</td></tr>)}</tbody></table></details>
    </div>
  );
}
