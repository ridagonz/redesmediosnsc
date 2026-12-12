import { DOW, n } from "@/lib/format";
import type { EnrichedPost, Profile } from "@/lib/types";
import type { CardPost } from "./PostCard";

export function toCard(p: EnrichedPost, profiles: Profile[]): CardPost {
  const pr = profiles.find((x) => x.slug === p.profile);
  return {
    id: p.id, platform: p.platform, f: p.f, t: p.t, c: p.c, u: p.u, v: p.v, r: p.r, re: p.re, cm: p.cm, s: p.s,
    sv: p.sv, ck: p.ck, rp: p.rp, nv: p.nv, engagement: p.engagement, er: p.er, aw: p.aw, th: p.th,
    profileName: pr?.name ?? p.profile, profileColor: pr?.color ?? "#334155",
  };
}

export function BarList({ rows, format = n }: { rows: { label: React.ReactNode; value: number; color?: string; extra?: string }[]; format?: (v: number) => string }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <div className="bars">
      {rows.map((r, i) => (
        <div className="row" key={i}>
          <div className="small" style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{r.label}</div>
          <div className="track"><div className="fill" style={{ width: `${(r.value / max) * 100}%`, background: r.color ?? "var(--accent)" }} /></div>
          <div className="v">{format(r.value)}{r.extra ? <span className="muted"> {r.extra}</span> : null}</div>
        </div>
      ))}
    </div>
  );
}

export function Heatmap({ cells, label = "vistas promedio por publicación" }: { cells: { dow: number; hour: number; count: number; avg: number }[]; label?: string }) {
  const max = Math.max(1, ...cells.map((c) => c.avg));
  return (
    <div>
      <div className="heat">
        <div />
        {Array.from({ length: 24 }, (_, h) => (
          <div className="hh" key={h}>{h % 3 === 0 ? h : ""}</div>
        ))}
        {DOW.map((d, di) => (
          <Row key={d} d={d} cells={cells.filter((c) => c.dow === di)} max={max} />
        ))}
      </div>
      <div className="small muted" style={{ marginTop: 8 }}>
        Color = {label} (hora Colombia). Celdas vacías: sin publicaciones en esa franja.
      </div>
    </div>
  );
}

function Row({ d, cells, max }: { d: string; cells: { hour: number; count: number; avg: number }[]; max: number }) {
  return (
    <>
      <div className="lbl">{d}</div>
      {cells.map((c) => {
        const k = c.count ? Math.sqrt(c.avg / max) : 0;
        return (
          <div
            key={c.hour}
            className="c"
            title={`${d} ${c.hour}:00 · ${c.count} publicaciones · ${n(c.avg)} promedio`}
            style={{ background: c.count ? `rgba(30, 58, 95, ${0.08 + k * 0.92})` : "#f1f5f9" }}
          />
        );
      })}
    </>
  );
}
