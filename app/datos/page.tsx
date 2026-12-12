import { getScopedData } from "@/lib/access";
import { PLATFORM_LABEL, full } from "@/lib/format";
import type { Platform } from "@/lib/types";

const LEVEL: Record<string, string> = { posts: "Publicaciones", stories: "Historias", account: "Cuenta" };

export default async function Datos() {
  const { viewer, data } = await getScopedData();
  const counts = new Map<string, number>();
  data.posts.forEach((p) => counts.set(`${p.profile}:${p.platform}`, (counts.get(`${p.profile}:${p.platform}`) ?? 0) + 1));
  const range = (slug: string, pl: string) => {
    const ps = data.posts.filter((p) => p.profile === slug && p.platform === pl).map((p) => p.date).sort();
    return ps.length ? `${ps[0]} → ${ps[ps.length - 1]}` : "sin datos";
  };
  return (
    <>
      <div className="head">
        <div>
          <h1>Datos y cargas</h1>
          <p>Actualizado: {new Date(data.generatedAt).toLocaleString("es-CO", { timeZone: "America/Bogota" })} (hora Colombia)</p>
        </div>
      </div>

      <div className="grid g3">
        {Object.entries(data.coverage).map(([k, c]) => {
          const [pl, lvl] = k.split(":");
          return (
            <div className="card" key={k}>
              <div className="muted small">{PLATFORM_LABEL[pl as Platform]} · {LEVEL[lvl] ?? lvl}</div>
              <div style={{ fontSize: 18, fontWeight: 600, marginTop: 4 }}>{c.from} → {c.to}</div>
            </div>
          );
        })}
      </div>

      <div className="card section">
        <div className="ch"><h2>Cobertura por perfil</h2><span>publicaciones cargadas</span></div>
        <table className="t">
          <thead><tr><th>Perfil</th><th>Red</th><th>Publicaciones</th><th>Rango de fechas</th></tr></thead>
          <tbody>
            {data.accounts.map((a) => {
              const pr = data.profiles.find((p) => p.slug === a.profile)!;
              return (
                <tr key={a.id}>
                  <td><span className="dot" style={{ background: pr.color }} />{pr.name}</td>
                  <td>{PLATFORM_LABEL[a.platform]}{a.username ? ` @${a.username}` : ""}</td>
                  <td>{full(counts.get(a.id) ?? 0)}</td>
                  <td className="muted">{range(a.profile, a.platform)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {viewer.isStaff && (
        <div className="card section">
          <div className="ch"><h2>Cómo actualizar</h2></div>
          <ol className="small" style={{ lineHeight: 1.7, margin: 0, paddingLeft: 18 }}>
            <li>En Meta Business Suite &gt; Estadísticas &gt; Contenido, elige todas las páginas o cuentas, el rango de fechas y exporta CSV de <b>Publicaciones</b> (Facebook e Instagram) y de <b>Historias</b>.</li>
            <li>Adjunta los CSV en el hilo del proyecto (y, si quieres, capturas del Resumen de cada perfil).</li>
            <li>Claude los procesa: si un periodo ya estaba cargado, las métricas se actualizan sin duplicar, y el dashboard se republica en Vercel.</li>
          </ol>
          <div className="note" style={{ marginTop: 12 }}>
            Vacíos actuales: Facebook solo trae datos desde el 12 sep 2026 · historias de IG: solo 3 en el export · no hay serie diaria de seguidores (requiere export de “Resultados” por página/cuenta).
          </div>
        </div>
      )}
    </>
  );
}
