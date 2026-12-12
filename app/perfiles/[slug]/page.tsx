import { notFound } from "next/navigation";
import FilterBar from "@/components/FilterBar";
import Kpi from "@/components/Kpi";
import { Bars, TrendChart } from "@/components/Charts";
import PostCard from "@/components/PostCard";
import { BarList, toCard } from "@/components/Blocks";
import { getScopedData } from "@/lib/access";
import { availableMonths, byFormat, defaultMonth, filterPosts, monthlySeries, parseFilters, prevMonth, totals } from "@/lib/data";
import { FORMAT_LABEL, PLATFORM_LABEL, full, monthLabel, n } from "@/lib/format";
import { getReport } from "@/lib/reports";

const METRIC_LABEL: Record<string, string> = {
  views: "Visualizaciones",
  views_followers: "Vistas de seguidores",
  views_non_followers: "Vistas de no seguidores",
  viewers: "Espectadores",
  reach: "Alcance",
  plays_3s: "Reproducciones de 3 s",
  interactions: "Interacciones con el contenido",
  watch_time_hours: "Tiempo de reproducción (horas)",
};

export default async function PerfilPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { slug } = await params;
  const sp = await searchParams;
  const { data } = await getScopedData();
  const pr = data.profiles.find((p) => p.slug === slug);
  if (!pr) notFound();
  const months = availableMonths(data);
  const f = { ...parseFilters(sp, months, defaultMonth(data, months)), profile: slug };
  const cur = filterPosts(data, f);
  const prevKey = f.month === "all" ? null : prevMonth(f.month);
  const P = prevKey ? totals(filterPosts(data, { ...f, month: prevKey })) : null;
  const T = totals(cur);
  const all = filterPosts(data, { ...f, month: "all" });
  const accs = data.accounts.filter((a) => a.profile === slug);

  const monthly = monthlySeries(all).map((m) => ({ month: m.month, Vistas: m.views, Alcance: m.reach, Interacciones: m.engagement, Publicaciones: m.posts }));
  const perPlatform = ["facebook", "instagram"].flatMap((pl) => {
    const ps = all.filter((p) => p.platform === pl);
    return ps.length ? [{ pl, rows: monthlySeries(ps) }] : [];
  });
  const months2 = Array.from(new Set(perPlatform.flatMap((x) => x.rows.map((r) => r.month)))).sort();
  const byPl = months2.map((m) => {
    const row: Record<string, string | number> = { month: m };
    for (const x of perPlatform) row[x.pl] = x.rows.find((r) => r.month === m)?.posts ?? 0;
    return row;
  });
  const top = [...cur].sort((a, b) => b.v - a.v).slice(0, 8);
  const summaries = data.summaries.filter((s) => s.profile === slug);
  const report = f.month !== "all" ? await getReport(f.month, slug) : null;

  return (
    <>
      <div className="head">
        <div>
          <h1><span className="dot" style={{ background: pr.color, width: 12, height: 12 }} />{pr.name}</h1>
          <p>
            {pr.region} · {accs.map((a) => PLATFORM_LABEL[a.platform] + (a.username ? ` @${a.username}` : "")).join(" · ")}
            {pr.portfolio ? ` · Portafolio comercial: ${pr.portfolio}` : ""}
          </p>
        </div>
        <FilterBar months={months} month={f.month} platform={f.platform} />
      </div>

      <div className="grid g6">
        <Kpi label="Publicaciones" value={T.posts} prev={P?.posts} />
        <Kpi label="Visualizaciones" value={T.views} prev={P?.views} />
        <Kpi label="Alcance (suma por pieza)" value={T.reach} prev={P?.reach} />
        <Kpi label="Interacciones" value={T.engagement} prev={P?.engagement} />
        <Kpi label="Tasa de interacción" value={T.er} prev={P?.er} kind="pct" />
        <Kpi label="Compartidos" value={T.shares} prev={P?.shares} />
      </div>

      <div className="grid g2 section">
        <div className="card">
          <div className="ch"><h2>Evolución mensual</h2><span>por mes de publicación</span></div>
          <TrendChart
            data={monthly}
            x="month"
            xKind="month"
            height={270}
            series={[
              { key: "Vistas", name: "Visualizaciones", color: "#1e3a5f" },
              { key: "Alcance", name: "Alcance", color: "#0f766e" },
              { key: "Interacciones", name: "Interacciones", color: "#a16207" },
            ]}
          />
        </div>
        <div className="card">
          <div className="ch"><h2>Frecuencia de publicación</h2><span>piezas por mes y red</span></div>
          <Bars
            data={byPl}
            x="month"
            xKind="month"
            height={270}
            series={perPlatform.map((x) => ({ key: x.pl, name: PLATFORM_LABEL[x.pl as "facebook"], color: x.pl === "facebook" ? "#1d4ed8" : "#be185d" }))}
          />
        </div>
      </div>

      <div className="grid g2 section">
        <div className="card">
          <div className="ch"><h2>Vistas por formato</h2><span>{f.month === "all" ? "todo el periodo" : monthLabel(f.month)}</span></div>
          <BarList
            rows={byFormat(cur).map((r) => ({
              label: `${PLATFORM_LABEL[r.platform]} · ${FORMAT_LABEL[r.format]}`,
              value: r.views,
              color: r.platform === "facebook" ? "#1d4ed8" : "#be185d",
              extra: `(${r.posts})`,
            }))}
          />
        </div>
        <div className="card">
          <div className="ch"><h2>Resumen oficial de Meta</h2><span>desde capturas de Business Suite</span></div>
          {summaries.length ? (
            summaries.map((s) => (
              <div key={s.platform + s.from} style={{ marginBottom: 14 }}>
                <h3>{PLATFORM_LABEL[s.platform]} · {s.from} a {s.to}</h3>
                <table className="t small" style={{ marginTop: 6 }}>
                  <tbody>
                    {Object.entries(s.metrics).map(([k, v]) => (
                      <tr key={k}><td>{METRIC_LABEL[k] ?? k}</td><td>{full(v)}</td></tr>
                    ))}
                  </tbody>
                </table>
                {s.notes && <div className="small muted" style={{ marginTop: 6 }}>{s.notes}</div>}
              </div>
            ))
          ) : (
            <div className="muted small">Aún no hay captura del resumen de este perfil. Comparte la captura de Estadísticas &gt; Resumen de contenido para agregar sus cifras oficiales (incluye historias y periodos que el CSV no trae).</div>
          )}
        </div>
      </div>

      {report && (report.status === "published" || report.what_was_done) && (
        <div className="card section report">
          <div className="ch"><h2>Informe de {monthLabel(f.month, true)}</h2><span>{report.status === "published" ? "publicado" : "borrador"}</span></div>
          <div className="grid g2">
            <div><h3>Qué se hizo</h3><p className="pre small">{report.what_was_done || "–"}</p></div>
            <div><h3>Estrategia</h3><p className="pre small">{report.strategy || "–"}</p></div>
            <div><h3>Hallazgos</h3><p className="pre small">{report.findings || "–"}</p></div>
            <div><h3>Próximos pasos</h3><p className="pre small">{report.next_steps || "–"}</p></div>
          </div>
        </div>
      )}

      <div className="section">
        <h2 style={{ marginBottom: 10 }}>Top contenido {f.month === "all" ? "del periodo" : `de ${monthLabel(f.month)}`} · {n(T.views)} vistas en {T.posts} piezas</h2>
        <div className="gallery">
          {top.map((p, i) => <PostCard key={p.a + p.id} p={toCard(p, data.profiles)} rank={i + 1} />)}
        </div>
      </div>
    </>
  );
}
