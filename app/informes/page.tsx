import FilterBar from "@/components/FilterBar";
import Kpi from "@/components/Kpi";
import PostCard from "@/components/PostCard";
import ReportEditor from "@/components/ReportEditor";
import { toCard } from "@/components/Blocks";
import ScopeSelect from "@/components/ScopeSelect";
import { getScopedData } from "@/lib/access";
import { availableMonths, byFormat, defaultMonth, filterPosts, heatmap, parseFilters, prevMonth, totals } from "@/lib/data";
import { DOW, FORMAT_LABEL, PLATFORM_LABEL, delta, monthLabel, n, pct } from "@/lib/format";
import { getReport } from "@/lib/reports";
import { authEnabled } from "@/lib/supabase/server";
import type { EnrichedPost, Profile } from "@/lib/types";

function suggest(cur: EnrichedPost[], prev: EnrichedPost[], profiles: Profile[]) {
  if (!cur.length) return "";
  const T = totals(cur);
  const P = totals(prev);
  const lines: string[] = [];
  const dv = delta(T.views, P.views);
  const dp = delta(T.posts, P.posts);
  lines.push(
    `• Se publicaron ${T.posts} piezas${dp != null ? ` (${dp >= 0 ? "+" : ""}${pct(dp, 0)} vs mes anterior)` : ""} con ${n(T.views)} visualizaciones${dv != null ? ` (${dv >= 0 ? "+" : ""}${pct(dv, 0)})` : ""} y una tasa de interacción de ${pct(T.er, 2)}.`,
  );
  const fm = byFormat(cur).filter((f) => f.posts >= 3).sort((a, b) => b.avgViews - a.avgViews);
  if (fm.length >= 2) {
    const a = fm[0], b = fm[fm.length - 1];
    lines.push(`• El formato con más vistas por pieza fue ${FORMAT_LABEL[a.format]} en ${PLATFORM_LABEL[a.platform]} (${n(a.avgViews)} por publicación), frente a ${n(b.avgViews)} de ${FORMAT_LABEL[b.format]} en ${PLATFORM_LABEL[b.platform]}.`);
  }
  const top = [...cur].sort((x, y) => y.v - x.v)[0];
  if (top) {
    const pr = profiles.find((p) => p.slug === top.profile);
    const share = T.views ? top.v / T.views : 0;
    lines.push(`• La pieza más vista (${pr?.name}, ${FORMAT_LABEL[top.f]}) sumó ${n(top.v)} vistas, el ${pct(share, 0)} del total del mes: «${top.c.replace(/\s+/g, " ").slice(0, 90)}${top.c.length > 90 ? "…" : ""}».`);
    if (share > 0.4) lines.push("• Alta dependencia de una sola pieza viral: el resultado del mes es frágil si no se replica el patrón.");
  }
  const cells = heatmap(cur).filter((c) => c.count >= 3).sort((a, b) => b.avg - a.avg);
  if (cells[0]) lines.push(`• Mejor franja observada: ${DOW[cells[0].dow]} ${cells[0].hour}:00 (${n(cells[0].avg)} vistas promedio en ${cells[0].count} piezas).`);
  const shares = T.shares, comments = T.comments;
  lines.push(`• Conversación: ${n(comments)} comentarios y ${n(shares)} compartidos; ${shares > comments ? "el contenido se difunde más de lo que se comenta" : "el contenido genera más conversación que difusión"}.`);
  return lines.join("\n");
}

export default async function Informes({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const { viewer, data } = await getScopedData();
  const months = availableMonths(data);
  const f = parseFilters(sp, months, defaultMonth(data, months));
  const month = f.month === "all" ? months[0] : f.month;
  const scope = typeof sp.perfil === "string" && data.profiles.some((p) => p.slug === sp.perfil) ? sp.perfil : viewer.isStaff ? "" : data.profiles[0]?.slug ?? "";
  const ff = { ...f, month, profile: scope || undefined };
  const cur = filterPosts(data, ff);
  const prevKey = prevMonth(month);
  const prev = filterPosts(data, { ...ff, month: prevKey });
  const T = totals(cur);
  const P = totals(prev);
  const pr = data.profiles.find((p) => p.slug === scope);
  const report = (await getReport(month, scope || null)) ?? {
    id: null, month, profile_id: null, what_was_done: "", strategy: "", findings: "", next_steps: "", status: "draft" as const,
  };
  const top = [...cur].sort((a, b) => b.v - a.v).slice(0, 4);
  const canEdit = viewer.isStaff;
  const visibleToClient = viewer.isStaff || report.status === "published";

  return (
    <>
      <div className="head">
        <div>
          <h1>Informe mensual · {pr ? pr.name : "Red completa"}</h1>
          <p>{monthLabel(month, true)} · {canEdit ? "Edita, guarda como borrador y publica para que el cliente lo vea." : "Informe publicado por el equipo."}</p>
        </div>
        <div className="filters">
          <FilterBar months={months} month={month} allowAll={false} />
          <ScopeSelect profiles={data.profiles} value={scope} allowNetwork={viewer.isStaff} />
        </div>
      </div>

      {!scope && <div className="info no-print" style={{ marginBottom: 14 }}>El informe de red completa es interno (solo equipo). Los clientes ven los informes publicados de sus perfiles.</div>}

      <div className="grid g6">
        <Kpi label="Publicaciones" value={T.posts} prev={P.posts} />
        <Kpi label="Visualizaciones" value={T.views} prev={P.views} />
        <Kpi label="Alcance (suma)" value={T.reach} prev={P.reach} />
        <Kpi label="Interacciones" value={T.engagement} prev={P.engagement} />
        <Kpi label="Tasa de interacción" value={T.er} prev={P.er} kind="pct" />
        <Kpi label="Compartidos" value={T.shares} prev={P.shares} />
      </div>

      <div className="section">
        {visibleToClient ? (
          <ReportEditor
            key={`${month}-${scope}`}
            initial={report}
            storageKey={`informe:${month}:${scope || "red"}`}
            canEdit={canEdit}
            suggested={canEdit ? suggest(cur, prev, data.profiles) : ""}
            remote={authEnabled}
          />
        ) : (
          <div className="card muted">El informe de este mes aún no ha sido publicado.</div>
        )}
      </div>

      {top.length > 0 && (
        <div className="section">
          <h2 style={{ marginBottom: 10 }}>Contenido destacado del mes</h2>
          <div className="gallery">
            {top.map((p, i) => <PostCard key={p.a + p.id} p={toCard(p, data.profiles)} rank={i + 1} />)}
          </div>
        </div>
      )}
    </>
  );
}
