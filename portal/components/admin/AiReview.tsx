import type { Warning } from "@/lib/import/verify";
import type { Draft } from "@/lib/import/ai";
import { fmtDateTime } from "@/lib/format";
export type AiMeta = { source?: { name: string; url: string; title: string; author: string | null; published_at: string | null; text: string }; facts?: Draft["hechos"]; doubts?: string[]; warnings?: Warning[]; similar?: { id: string; title: string }[]; image_query?: string };
const STATE: Record<string, string> = { confirmado: "Confirmado según la fuente", denuncia: "Denuncia", opinion: "Opinión", en_investigacion: "En investigación" };
/** Lo que el editor debe contrastar antes de aprobar un borrador redactado con IA. */
export function AiReview({ ai }: { ai: AiMeta }) {
  const s = ai.source;
  const safe = s?.url && /^https?:\/\//.test(s.url) ? s.url : null;
  return (
    <section className="border-l-8 border-ambar bg-white p-5" aria-labelledby="ia" data-testid="revision-ia">
      <h2 id="ia" className="text-lg font-extrabold">Borrador redactado con IA: revísalo antes de publicar</h2>
      {s && <p className="mt-2 leading-snug">Fuente: {safe ? <a href={safe} target="_blank" rel="noopener nofollow" className="font-semibold text-rojo-texto underline">{s.title || s.name}</a> : <strong>{s.title || s.name}</strong>}{s.title && `, ${s.name}`}{s.author && `, por ${s.author}`}{s.published_at && !Number.isNaN(Date.parse(s.published_at)) && `, ${fmtDateTime(s.published_at)}`}</p>}
      {Boolean(ai.warnings?.length) && <><h3 className="mt-4 font-bold">No coincide con la fuente</h3><ul className="mt-1.5 flex flex-col gap-1.5">{ai.warnings!.map((w, i) => <li key={i} className={`border-l-4 pl-3 leading-snug ${w.level === "alto" ? "border-rojo font-semibold" : "border-linea"}`}>{w.text}</li>)}</ul></>}
      {Boolean(ai.doubts?.length) && <><h3 className="mt-4 font-bold">Por verificar</h3><ul className="mt-1.5 list-disc pl-5">{ai.doubts!.map((d, i) => <li key={i}>{d}</li>)}</ul></>}
      {Boolean(ai.similar?.length) && <><h3 className="mt-4 font-bold">Noticias parecidas ya creadas</h3><ul className="mt-1.5">{ai.similar!.map((x) => <li key={x.id}><a className="text-rojo-texto underline" href={`/admin/noticias/${x.id}`}>{x.title}</a></li>)}</ul></>}
      {Boolean(ai.facts?.length) && <details className="mt-4"><summary className="font-bold">Hechos identificados ({ai.facts!.length})</summary><ul className="mt-2 divide-y divide-linea">{ai.facts!.map((h, i) => <li key={i} className="py-2 leading-snug">{h.texto}<span className="block text-sm text-gris"><strong>{STATE[h.estado] ?? h.estado}</strong>{h.atribucion && `. Lo afirma: ${h.atribucion}`}</span></li>)}</ul></details>}
      {s?.text && <details className="mt-3"><summary className="font-bold">Texto de la fuente</summary><p className="mt-2 max-h-80 overflow-y-auto whitespace-pre-wrap bg-humo p-4 text-[0.9375rem]">{s.text}</p></details>}
    </section>
  );
}
