import Link from "next/link";
import FilterBar from "@/components/FilterBar";
import NetworkTabs from "@/components/NetworkTabs";
import Kpi from "@/components/Kpi";
import { TrendChart, Bars } from "@/components/Charts";
import PostCard from "@/components/PostCard";
import { toCard } from "@/components/Blocks";
import { getScopedData } from "@/lib/access";
import { availableMonths, defaultMonth, filterPosts, groupBy, parseFilters, prevMonth, totals, weeklySeries } from "@/lib/data";
import { delta, monthLabel, n, pct } from "@/lib/format";

export default async function Overview({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const { data } = await getScopedData();
  const months = availableMonths(data);
  const f = parseFilters(sp, months, defaultMonth(data, months));
  const base = data.posts.filter((p) => !f.platform || p.platform === f.platform);
  const cur = filterPosts(data, f);
  const prevKey = f.month === "all" ? null : prevMonth(f.month);
  const prev = prevKey ? filterPosts(data, { ...f, month: prevKey }) : [];
  const T = totals(cur);
  const P = prevKey ? totals(prev) : null;

  const weekly = weeklySeries(base, data.profiles, (p) => p.v);
  const byMonthProfile = Array.from(groupBy(base, (p) => p.month).entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, ps]) => {
      const row: Record<string, number | string> = { month };
      for (const pr of data.profiles) row[pr.slug] = ps.filter((p) => p.profile === pr.slug).length;
      return row;
    });

  const rows = data.profiles.map((pr) => {
    const c = totals(cur.filter((p) => p.profile === pr.slug));
    const pv = totals(prev.filter((p) => p.profile === pr.slug));
    return { pr, c, pv };
  }).sort((a, b) => b.c.views - a.c.views);

  const alerts = rows.filter((r) => prevKey && r.pv.posts >= 10 && r.c.posts < r.pv.posts * 0.5);
  const top = [...cur].sort((a, b) => b.v - a.v).slice(0, 8);
  const fbFrom = data.coverage["facebook:posts"]?.from;
  const fbGap = f.month !== "all" && fbFrom && f.platform !== "instagram" && f.month < fbFrom.slice(0, 7);
  const series = data.profiles.map((p) => ({ key: p.slug, name: p.name, color: p.color }));

  return (
    <>
      <div className="head">
        <div>
          <h1>Resumen de red</h1>
          <p>{f.month === "all" ? "Todo el periodo cargado" : monthLabel(f.month, true)} · {f.platform ? data.accounts.filter((a) => a.platform === f.platform).length : data.profiles.length} perfiles · métricas acumuladas al corte del CSV</p>
        </div>
        <FilterBar months={months} month={f.month} hidePlatform />
      </div>
      <NetworkTabs value={f.platform} counts={{ facebook: data.accounts.filter((a) => a.platform === "facebook").length, instagram: data.accounts.filter((a) => a.platform === "instagram").length }} />

      {fbGap && <div className="note" style={{ marginBottom: 14 }}>Facebook solo tiene datos desde {fbFrom}. Para este mes se muestra únicamente Instagram; pide el export de FB de junio a septiembre para completar.</div>}

      <div className="grid g6">
        <Kpi label="Publicaciones" value={T.posts} prev={P?.posts} />
        <Kpi label="Visualizaciones" value={T.views} prev={P?.views} />
        <Kpi label="Alcance (suma por pieza)" value={T.reach} prev={P?.reach} />
        <Kpi label="Interacciones" value={T.engagement} prev={P?.engagement} />
        <Kpi label="Tasa de interacción" value={T.er} prev={P?.er} kind="pct" />
        <Kpi label="Vistas por publicación" value={T.avgViews} prev={P?.avgViews} />
      </div>

      {alerts.length > 0 && (
        <div className="note section">
          <b>Alerta de volumen:</b>{" "}
          {alerts.map((a) => `${a.pr.name} (${a.pv.posts} → ${a.c.posts} publicaciones)`).join(" · ")}. Bajar la frecuencia de forma abrupta reduce la distribución del algoritmo en las semanas siguientes.
        </div>
      )}

      <div className="grid g2 section">
        <div className="card">
          <div className="ch"><h2>Evolución de visualizaciones</h2><span>por semana de publicación</span></div>
          <TrendChart data={weekly} x="week" series={series} stacked height={300} />
        </div>
        <div className="card">
          <div className="ch"><h2>Publicaciones por mes</h2><span>volumen por perfil{fbFrom && !f.platform ? ` · FB desde ${fbFrom}` : ""}</span></div>
          <Bars data={byMonthProfile} x="month" series={series} stacked height={300} xKind="month" />
        </div>
      </div>

      <div className="card section">
        <div className="ch"><h2>Rendimiento por perfil</h2><span>{f.month === "all" ? "todo el periodo" : `${monthLabel(f.month)} vs ${prevKey ? monthLabel(prevKey) : ""}`}</span></div>
        <table className="t">
          <thead>
            <tr><th>Perfil</th><th>Publicaciones</th><th>Visualizaciones</th><th>Δ vistas</th><th>Alcance</th><th>Interacciones</th><th>Tasa</th><th>Vistas / pub.</th></tr>
          </thead>
          <tbody>
            {rows.map(({ pr, c, pv }) => {
              const d = delta(c.views, pv.views);
              return (
                <tr key={pr.slug}>
                  <td><span className="dot" style={{ background: pr.color }} /><Link href={`/perfiles/${pr.slug}?mes=${f.month}`}>{pr.name}</Link></td>
                  <td>{c.posts}</td>
                  <td>{n(c.views)}</td>
                  <td className={d == null ? "muted" : d >= 0 ? "up" : "down"}>{d == null ? "–" : `${d >= 0 ? "+" : ""}${pct(d, 0)}`}</td>
                  <td>{n(c.reach)}</td>
                  <td>{n(c.engagement)}</td>
                  <td>{pct(c.er, 2)}</td>
                  <td>{n(c.avgViews)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="section">
        <div className="head" style={{ marginBottom: 10 }}>
          <h2>Contenido más visto del periodo</h2>
          <Link className="btn" href={`/contenido?mes=${f.month}${f.platform ? `&red=${f.platform}` : ""}`}>Ver galería completa</Link>
        </div>
        <div className="gallery">
          {top.map((p, i) => <PostCard key={p.a + p.id} p={toCard(p, data.profiles)} rank={i + 1} />)}
        </div>
      </div>
    </>
  );
}
