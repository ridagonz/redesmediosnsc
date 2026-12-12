import Link from "next/link";
import { getScopedData } from "@/lib/access";
import { availableMonths, defaultMonth, totals } from "@/lib/data";
import { monthLabel, n, pct, PLATFORM_LABEL } from "@/lib/format";

export default async function Perfiles() {
  const { data } = await getScopedData();
  const months = availableMonths(data);
  const m = defaultMonth(data, months);
  return (
    <>
      <div className="head">
        <div>
          <h1>Perfiles</h1>
          <p>Cifras de {monthLabel(m, true)}. Clic en un perfil para ver su evolución.</p>
        </div>
      </div>
      <div className="grid g3">
        {data.profiles.map((pr) => {
          const ps = data.posts.filter((p) => p.profile === pr.slug && p.month === m);
          const t = totals(ps);
          const accs = data.accounts.filter((a) => a.profile === pr.slug);
          return (
            <Link key={pr.slug} href={`/perfiles/${pr.slug}`} className="card" style={{ textDecoration: "none", borderTop: `3px solid ${pr.color}` }}>
              <div className="ch"><h2>{pr.name}</h2><span>{pr.region}</span></div>
              <div className="small muted" style={{ marginBottom: 10 }}>
                {accs.map((a) => PLATFORM_LABEL[a.platform] + (a.username ? ` @${a.username}` : "")).join(" · ")}
                {pr.portfolio ? ` · Portafolio: ${pr.portfolio}` : ""}
              </div>
              <div className="grid g3">
                <div><div className="muted small">Publicaciones</div><b>{t.posts}</b></div>
                <div><div className="muted small">Vistas</div><b>{n(t.views)}</b></div>
                <div><div className="muted small">Tasa</div><b>{pct(t.er, 2)}</b></div>
              </div>
            </Link>
          );
        })}
      </div>
    </>
  );
}
