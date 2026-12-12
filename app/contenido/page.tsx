import Link from "next/link";
import FilterBar from "@/components/FilterBar";
import PostCard from "@/components/PostCard";
import { toCard } from "@/components/Blocks";
import { getScopedData } from "@/lib/access";
import { availableMonths, defaultMonth, filterPosts, parseFilters, totals } from "@/lib/data";
import { monthLabel, n, pct } from "@/lib/format";
import type { EnrichedPost, Format } from "@/lib/types";

const SORTS: Record<string, { label: string; fn: (p: EnrichedPost) => number }> = {
  vistas: { label: "Visualizaciones", fn: (p) => p.v },
  alcance: { label: "Alcance", fn: (p) => p.r },
  interacciones: { label: "Interacciones", fn: (p) => p.engagement },
  tasa: { label: "Tasa de interacción", fn: (p) => (p.r >= 100 ? p.er : 0) },
  compartidos: { label: "Compartidos", fn: (p) => p.s },
  comentarios: { label: "Comentarios", fn: (p) => p.cm },
  guardados: { label: "Guardados", fn: (p) => p.sv },
  recientes: { label: "Más recientes", fn: (p) => Date.parse(p.t) },
};
const PAGE = 48;

export default async function Contenido({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const { data } = await getScopedData();
  const months = availableMonths(data);
  const f = parseFilters(sp, months, defaultMonth(data, months));
  const sortKey = typeof sp.orden === "string" && SORTS[sp.orden] ? sp.orden : "vistas";
  const page = Math.max(1, Number(sp.p ?? 1) || 1);
  const list = filterPosts(data, f).sort((a, b) => SORTS[sortKey].fn(b) - SORTS[sortKey].fn(a));
  const T = totals(list);
  const formats = Array.from(new Set(data.posts.map((p) => p.f))) as Format[];
  const shown = list.slice(0, page * PAGE);
  const q = new URLSearchParams(Object.entries(sp).filter(([, v]) => typeof v === "string") as [string, string][]);
  q.set("p", String(page + 1));

  return (
    <>
      <div className="head">
        <div>
          <h1>Contenido</h1>
          <p>
            {list.length} publicaciones · {n(T.views)} vistas · {n(T.engagement)} interacciones · tasa {pct(T.er, 2)}
            {f.month !== "all" ? ` · ${monthLabel(f.month, true)}` : ""}
          </p>
        </div>
        <FilterBar
          months={months}
          month={f.month}
          profiles={data.profiles}
          profile={f.profile}
          platform={f.platform}
          format={f.format}
          formats={formats}
          sort={{ value: sortKey, options: Object.entries(SORTS).map(([value, s]) => ({ value, label: s.label })) }}
        />
      </div>
      <div className="info" style={{ marginBottom: 14 }}>
        Clic en cualquier tarjeta para ver la publicación original incrustada (Facebook / Instagram) con sus métricas. Las historias no se pueden incrustar: se muestran con su texto y se pueden complementar con capturas.
      </div>
      <div className="gallery">
        {shown.map((p, i) => <PostCard key={p.a + p.id} p={toCard(p, data.profiles)} rank={sortKey === "recientes" ? undefined : i + 1} />)}
      </div>
      {shown.length < list.length && (
        <div style={{ textAlign: "center", marginTop: 20 }}>
          <Link className="btn" href={`/contenido?${q.toString()}`} scroll={false}>Ver más ({list.length - shown.length} restantes)</Link>
        </div>
      )}
      {!list.length && <div className="card muted">No hay publicaciones con estos filtros.</div>}
    </>
  );
}
