import Link from "next/link";
import FilterBar from "@/components/FilterBar";
import { Bars } from "@/components/Charts";
import { getScopedData } from "@/lib/access";
import { availableMonths, defaultMonth, filterPosts, parseFilters, totals } from "@/lib/data";
import { FORMAT_LABEL, monthLabel, n, pct } from "@/lib/format";

export default async function Comparativo({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const { data } = await getScopedData();
  const months = availableMonths(data);
  const f = parseFilters(sp, months, defaultMonth(data, months));
  const cur = filterPosts(data, f);

  const rows = data.profiles.map((pr) => {
    const ps = cur.filter((p) => p.profile === pr.slug);
    const t = totals(ps);
    const fb = totals(ps.filter((p) => p.platform === "facebook"));
    const ig = totals(ps.filter((p) => p.platform === "instagram"));
    const best = [...ps].sort((a, b) => b.v - a.v)[0];
    const fmtCount = new Map<string, number>();
    ps.forEach((p) => fmtCount.set(p.f, (fmtCount.get(p.f) ?? 0) + p.v));
    const topFmt = [...fmtCount.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
    return { pr, t, fb, ig, best, topFmt };
  });
  const rank = (key: (r: (typeof rows)[number]) => number) => {
    const sorted = [...rows].sort((a, b) => key(b) - key(a)).map((r) => r.pr.slug);
    return (slug: string) => sorted.indexOf(slug) + 1;
  };
  const rViews = rank((r) => r.t.views);
  const rEr = rank((r) => r.t.er);
  const chart = rows.map((r) => ({ name: r.pr.name, Facebook: r.fb.views, Instagram: r.ig.views }));

  return (
    <>
      <div className="head">
        <div>
          <h1>Comparativo entre perfiles</h1>
          <p>{f.month === "all" ? "Todo el periodo" : monthLabel(f.month, true)} · ranking por alcance de contenido y eficiencia</p>
        </div>
        <FilterBar months={months} month={f.month} platform={f.platform} />
      </div>

      <div className="card">
        <div className="ch"><h2>Visualizaciones por perfil y red</h2></div>
        <Bars data={chart} x="name" stacked height={300} series={[{ key: "Facebook", name: "Facebook", color: "#1d4ed8" }, { key: "Instagram", name: "Instagram", color: "#be185d" }]} />
      </div>

      <div className="card section">
        <table className="t">
          <thead>
            <tr><th>Perfil</th><th>Región</th><th>Pub.</th><th>Vistas</th><th>#</th><th>Alcance</th><th>Interacc.</th><th>Tasa</th><th>#</th><th>Compart.</th><th>Vistas/pub.</th><th>Formato top</th></tr>
          </thead>
          <tbody>
            {[...rows].sort((a, b) => b.t.views - a.t.views).map((r) => (
              <tr key={r.pr.slug}>
                <td><span className="dot" style={{ background: r.pr.color }} /><Link href={`/perfiles/${r.pr.slug}?mes=${f.month}`}>{r.pr.name}</Link></td>
                <td className="muted">{r.pr.region}</td>
                <td>{r.t.posts}</td>
                <td>{n(r.t.views)}</td>
                <td className="muted">{rViews(r.pr.slug)}</td>
                <td>{n(r.t.reach)}</td>
                <td>{n(r.t.engagement)}</td>
                <td>{pct(r.t.er, 2)}</td>
                <td className="muted">{rEr(r.pr.slug)}</td>
                <td>{n(r.t.shares)}</td>
                <td>{n(r.t.avgViews)}</td>
                <td>{r.topFmt ? FORMAT_LABEL[r.topFmt as keyof typeof FORMAT_LABEL] : "–"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
