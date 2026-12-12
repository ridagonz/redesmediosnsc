import FilterBar from "@/components/FilterBar";
import Kpi from "@/components/Kpi";
import { Bars } from "@/components/Charts";
import { BarList, Heatmap } from "@/components/Blocks";
import { getScopedData } from "@/lib/access";
import { availableMonths, byFormat, defaultMonth, filterPosts, heatmap, monthlySeries, parseFilters, prevMonth, totals } from "@/lib/data";
import { FORMAT_LABEL, PLATFORM_LABEL, monthLabel, n, pct } from "@/lib/format";

export default async function Engagement({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const { data } = await getScopedData();
  const months = availableMonths(data);
  const f = parseFilters(sp, months, defaultMonth(data, months));
  const cur = filterPosts(data, f);
  const prevKey = f.month === "all" ? null : prevMonth(f.month);
  const P = prevKey ? totals(filterPosts(data, { ...f, month: prevKey })) : null;
  const T = totals(cur);
  const allRange = filterPosts(data, { ...f, month: "all" });
  const monthly = monthlySeries(allRange).map((m) => ({
    month: m.month, Reacciones: m.reactions, Comentarios: m.comments, Compartidos: m.shares, Guardados: m.saves,
  }));
  const formats = byFormat(cur);
  const heat = heatmap(cur.length >= 40 ? cur : allRange);

  return (
    <>
      <div className="head">
        <div>
          <h1>Engagement</h1>
          <p>Interacciones = reacciones o me gusta + comentarios + compartidos + guardados + respuestas. Tasa = interacciones / alcance.</p>
        </div>
        <FilterBar months={months} month={f.month} profiles={data.profiles} profile={f.profile} platform={f.platform} />
      </div>

      <div className="grid g6">
        <Kpi label="Reacciones / me gusta" value={T.reactions} prev={P?.reactions} />
        <Kpi label="Comentarios" value={T.comments} prev={P?.comments} />
        <Kpi label="Compartidos" value={T.shares} prev={P?.shares} />
        <Kpi label="Guardados (IG)" value={T.saves} prev={P?.saves} />
        <Kpi label="Clics (FB)" value={T.clicks} prev={P?.clicks} />
        <Kpi label="Seguidores ganados (IG)" value={T.follows} prev={P?.follows} hint="atribuidos a publicaciones" />
      </div>

      <div className="grid g2 section">
        <div className="card">
          <div className="ch"><h2>Interacciones por mes</h2><span>composición</span></div>
          <Bars
            data={monthly}
            x="month"
            xKind="month"
            stacked
            height={280}
            series={[
              { key: "Reacciones", name: "Reacciones / me gusta", color: "#1e3a5f" },
              { key: "Comentarios", name: "Comentarios", color: "#0f766e" },
              { key: "Compartidos", name: "Compartidos", color: "#a16207" },
              { key: "Guardados", name: "Guardados", color: "#9333ea" },
            ]}
          />
        </div>
        <div className="card">
          <div className="ch"><h2>Mejor franja para publicar</h2><span>{cur.length >= 40 ? (f.month === "all" ? "todo el periodo" : monthLabel(f.month)) : "todo el periodo (pocas piezas en el mes)"}</span></div>
          <Heatmap cells={heat} />
        </div>
      </div>

      <div className="card section">
        <div className="ch"><h2>Rendimiento por formato</h2><span>{f.month === "all" ? "todo el periodo" : monthLabel(f.month)}</span></div>
        <table className="t">
          <thead>
            <tr><th>Red · formato</th><th>Publicaciones</th><th>Vistas</th><th>Vistas / pub.</th><th>Interacciones</th><th>Interacc. / pub.</th><th>Tasa</th><th>Compartidos</th></tr>
          </thead>
          <tbody>
            {formats.map((r) => (
              <tr key={r.platform + r.format}>
                <td><span className={`badge ${r.platform === "facebook" ? "fb" : "ig"}`}>{PLATFORM_LABEL[r.platform]}</span> {FORMAT_LABEL[r.format]}</td>
                <td>{r.posts}</td>
                <td>{n(r.views)}</td>
                <td>{n(r.avgViews)}</td>
                <td>{n(r.engagement)}</td>
                <td>{(r.engagement / Math.max(1, r.posts)).toFixed(1)}</td>
                <td>{pct(r.er, 2)}</td>
                <td>{n(r.shares)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="card section">
        <div className="ch"><h2>Tasa de interacción por perfil</h2><span>{f.month === "all" ? "todo el periodo" : monthLabel(f.month)}</span></div>
        <BarList
          format={(v) => pct(v, 2)}
          rows={data.profiles
            .map((pr) => ({ pr, t: totals(cur.filter((p) => p.profile === pr.slug)) }))
            .filter((x) => x.t.posts > 0)
            .sort((a, b) => b.t.er - a.t.er)
            .map(({ pr, t }) => ({ label: pr.name, value: t.er, color: pr.color, extra: `(${t.posts})` }))}
        />
      </div>
    </>
  );
}
