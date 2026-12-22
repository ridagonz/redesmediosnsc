"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowUp, Plus, Trash2, X } from "lucide-react";
import { changeStatus, restoreRevision, saveArticle } from "@/app/admin/actions";
import { DEPARTMENTS } from "@/lib/departments";
import { parseEmbed, PROVIDER_LABEL } from "@/lib/embeds";
import { fmtDateTime, fromLocalInput, stripHtml, toLocalInput } from "@/lib/format";
import { articleSlug } from "@/lib/slug";
import type { Correction, GalleryImage, Media, Source, Status } from "@/lib/types";
import type { Transition } from "@/lib/server/articles";
import { AiReview, type AiMeta } from "./AiReview";
import { MediaPicker } from "./MediaPicker";
import { RichEditor } from "./RichEditor";
import { Button, Check, ConfirmButton, Field, Input, Modal, Panel, Select, StatusBadge, Textarea, useAct, useToast } from "./ui";
import { btn } from "./estilos";

export type Form = {
  title: string; slug: string; subtitle: string; body_html: string; category_id: string | null; byline: string;
  cover_media_id: string | null; cover_alt: string; cover_credit: string; gallery: GalleryImage[]; video_url: string; video_vertical: boolean;
  sources: Source[]; corrections: Correction[]; department: string; city: string; is_breaking: boolean; breaking_until: string | null;
  is_sponsored: boolean; sponsor_name: string; seo_title: string; seo_description: string; tags: string[];
};
export type EditorMeta = { id: string; status: Status; updated_at: string; published_at: string | null; slug: string; trashed: boolean; is_demo: boolean };
type Rev = { id: number; action: string; created_at: string; who: string; title: string };
const move = <T,>(l: T[], i: number, d: number) => { const n = [...l]; const [x] = n.splice(i, 1); n.splice(i + d, 0, x); return n; };

function TagInput({ value, onChange, known, disabled }: { value: string[]; onChange: (t: string[]) => void; known: string[]; disabled: boolean }) {
  const [v, setV] = useState("");
  const add = () => { const t = v.trim().replace(/,$/, ""); if (t.length >= 2 && !value.some((x) => x.toLowerCase() === t.toLowerCase())) onChange([...value, t].slice(0, 15)); setV(""); };
  return <div><Field label="Etiquetas" hint="Escribe y presiona Enter. Entre 3 y 7 es suficiente."><Input list="etiquetas" value={v} disabled={disabled} onChange={(e) => setV(e.target.value)} onBlur={add} onKeyDown={(e) => { if (e.key === "Enter" || e.key === ",") { e.preventDefault(); add(); } }} /></Field>
    <datalist id="etiquetas">{known.map((k) => <option key={k} value={k} />)}</datalist>
    <ul className="mt-2 flex flex-wrap gap-1.5">{value.map((t) => <li key={t} className="flex items-center bg-humo pl-3 text-sm font-semibold">{t}<button type="button" disabled={disabled} aria-label={`Quitar ${t}`} className="grid size-9 place-items-center hover:text-rojo-texto" onClick={() => onChange(value.filter((x) => x !== t))}><X size={15} /></button></li>)}</ul></div>;
}
const Count = ({ n, max }: { n: number; max: number }) => <span className={n > max ? "font-semibold text-rojo-texto" : ""}>{n} de {max} caracteres recomendados</span>;

export function ArticleEditor({ initial, meta: m0, cover: c0, categories, tags, editor, ai, revisions }: {
  initial: Form; meta: EditorMeta | null; cover: { url: string } | null; categories: { id: string; name: string }[]; tags: string[]; editor: boolean; ai: AiMeta | null; revisions: Rev[];
}) {
  const [f, setF] = useState(initial), [meta, setMeta] = useState(m0), [cover, setCover] = useState(c0);
  const [dirty, setDirty] = useState(false), [pick, setPick] = useState<"cover" | "gallery" | "video" | null>(null), [sched, setSched] = useState(false);
  const [at, setAt] = useState(toLocalInput(m0?.published_at ?? null));
  const { act, busy } = useAct(), router = useRouter(), toast = useToast();
  const seq = useRef(0);
  const set = useCallback(<K extends keyof Form>(k: K, v: Form[K]) => { seq.current++; setF((p) => ({ ...p, [k]: v })); setDirty(true); }, []);
  const status = meta?.status ?? "draft";
  const live = ["published", "scheduled"].includes(status);
  const locked = Boolean(meta?.trashed) || (!editor && !["draft", "review"].includes(status));

  useEffect(() => { if (!dirty) return; const h = (e: BeforeUnloadEvent) => e.preventDefault(); addEventListener("beforeunload", h); return () => removeEventListener("beforeunload", h); }, [dirty]);

  const save = useCallback((to?: Transition, when?: string | null) => {
    if (f.title.trim().length < 4) return toast("Escribe un titular de al menos 4 caracteres.", true);
    const n = seq.current;
    const body = { ...f, slug: f.slug || (meta ? meta.slug : ""), sources: f.sources.filter((s) => s.title.trim() || s.url.trim()), corrections: f.corrections.filter((c) => c.text.trim()), breaking_until: f.is_breaking ? f.breaking_until : null };
    act(() => saveArticle(meta?.id ?? null, body, { to, at: when, expect: meta?.updated_at }), null, (r) => {
      // Si se siguió escribiendo mientras guardaba, lo nuevo continúa pendiente
      const same = seq.current === n; if (same) setDirty(false);
      setMeta({ id: r.id, status: r.status as Status, updated_at: r.updated_at, published_at: r.published_at, slug: r.slug, trashed: false, is_demo: meta?.is_demo ?? false });
      setF((p) => ({ ...p, slug: p.slug === body.slug ? r.slug : p.slug })); if (r.published_at) setAt(toLocalInput(r.published_at));
      if (r.problem) toast(`Los cambios se guardaron, pero el estado no cambió. ${r.problem}`, true);
      else toast(to === "publish" ? (r.status === "scheduled" ? `Programada para el ${fmtDateTime(r.published_at!)}` : "Noticia publicada") : to === "review" ? "Enviada a revisión" : to === "draft" ? "Retirada del sitio. Quedó como borrador" : to === "archive" ? "Noticia archivada" : "Cambios guardados");
      if (!meta) { if (same) router.replace(`/admin/noticias/${r.id}`); else window.history.replaceState(null, "", `/admin/noticias/${r.id}`); }
    });
  }, [act, f, meta, router, toast]);
  useEffect(() => { const h = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") { e.preventDefault(); if (!busy && !locked) save(); } }; addEventListener("keydown", h); return () => removeEventListener("keydown", h); }, [busy, locked, save]);

  const video = f.video_url ? parseEmbed(f.video_url) : null;
  const picked = (m: Media) => {
    if (pick === "cover") { setCover({ url: m.url }); set("cover_media_id", m.id); set("cover_alt", m.alt); set("cover_credit", m.credit); }
    if (pick === "gallery") { if (f.gallery.some((g) => g.url === m.url)) toast("Esa foto ya está en la galería.", true); else set("gallery", [...f.gallery, { url: m.url, alt: m.alt, credit: m.credit, width: m.width ?? 1200, height: m.height ?? 800 }]); }
    if (pick === "video") { set("video_url", m.url); if (m.width && m.height) set("video_vertical", m.height > m.width); }
    setPick(null);
  };
  const D = { disabled: locked };
  return (
    <div className="pb-24">
      <header className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3"><h1 className="text-xl font-extrabold">{meta ? "Editar noticia" : "Escribir noticia"}</h1><StatusBadge s={status} />
          {meta?.published_at && live && <span className="text-sm text-gris">{status === "scheduled" ? "Sale" : "Publicada"} el {fmtDateTime(meta.published_at)}</span>}
          <span className="text-sm text-gris" role="status">{busy ? "Guardando…" : dirty ? "Cambios sin guardar" : meta ? "Todo guardado" : ""}</span></div>
        {meta && <div className="flex flex-wrap gap-2"><a href={`/admin/noticias/${meta.id}/vista-previa`} target="_blank" className={btn("quiet", true)} title="Muestra la última versión guardada">Vista previa</a>
          {status === "published" && <a href={`/noticia/${meta.slug}`} target="_blank" rel="noopener" className={btn("quiet", true)} data-testid="ver-publica">Ver publicada</a>}</div>}
      </header>
      {meta?.trashed && <p className="mb-5 border-l-8 border-rojo bg-white p-4 font-semibold">Esta noticia está en la papelera. Recupérala desde Noticias para editarla.</p>}
      {!meta?.trashed && locked && <p className="mb-5 border-l-8 border-ambar bg-white p-4 font-semibold">Ya está publicada. Pide a un editor los cambios que necesites.</p>}
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_21rem]">
        <div className="flex min-w-0 flex-col gap-5">
          {ai && <AiReview ai={ai} />}
          <Panel><div className="flex flex-col gap-4">
            <Field label="Titular" hint={<Count n={f.title.length} max={95} />}><Textarea {...D} rows={2} value={f.title} maxLength={220} onChange={(e) => set("title", e.target.value.replace(/\n/g, " "))} className="titular !text-[1.7rem]" /></Field>
            <Field label="Entradilla" hint={<Count n={f.subtitle.length} max={220} />}><Textarea {...D} rows={2} value={f.subtitle} maxLength={500} onChange={(e) => set("subtitle", e.target.value)} /></Field>
            <div><p className="mb-1 text-sm font-semibold">Texto de la noticia</p><RichEditor label="Texto de la noticia" value={initial.body_html} disabled={locked} onChange={(h) => set("body_html", h)} /></div>
          </div></Panel>
          <Panel title="Galería de fotos" actions={!locked && <Button small onClick={() => setPick("gallery")}><Plus size={16} />Agregar foto</Button>}>
            {f.gallery.length ? <ul className="flex flex-col gap-3">{f.gallery.map((g, i) => <li key={g.url} className="flex flex-wrap items-center gap-3 border border-linea p-2 sm:flex-nowrap">{/* eslint-disable-next-line @next/next/no-img-element */}<img src={g.url} alt="" className="h-16 w-24 shrink-0 bg-humo object-cover" />
              <Input {...D} aria-label={`Pie de foto ${i + 1}`} value={g.alt} className="!mt-0" onChange={(e) => set("gallery", f.gallery.map((x, j) => j === i ? { ...x, alt: e.target.value } : x))} /><Input {...D} aria-label={`Crédito de la foto ${i + 1}`} value={g.credit} className="!mt-0 sm:!w-48" onChange={(e) => set("gallery", f.gallery.map((x, j) => j === i ? { ...x, credit: e.target.value } : x))} />
              <span className="flex"><button type="button" aria-label="Subir" disabled={locked || !i} onClick={() => set("gallery", move(f.gallery, i, -1))} className="grid size-9 place-items-center disabled:opacity-30"><ArrowUp size={16} /></button><button type="button" aria-label="Bajar" disabled={locked || i === f.gallery.length - 1} onClick={() => set("gallery", move(f.gallery, i, 1))} className="grid size-9 place-items-center disabled:opacity-30"><ArrowDown size={16} /></button><button type="button" aria-label="Quitar foto" disabled={locked} onClick={() => set("gallery", f.gallery.filter((_, j) => j !== i))} className="grid size-9 place-items-center hover:text-rojo-texto"><Trash2 size={16} /></button></span></li>)}</ul> : <p className="text-gris">Las fotos adicionales aparecen al final de la noticia.</p>}
          </Panel>
          <Panel title="Fuentes" actions={!locked && <Button small onClick={() => set("sources", [...f.sources, { title: "", url: "" }])}><Plus size={16} />Agregar fuente</Button>}>
            {f.sources.length ? <ul className="flex flex-col gap-2">{f.sources.map((s, i) => <li key={i} className="flex flex-col gap-2 sm:flex-row"><Input {...D} aria-label={`Fuente ${i + 1}`} placeholder="Entidad, medio o documento" value={s.title} className="!mt-0" onChange={(e) => set("sources", f.sources.map((x, j) => j === i ? { ...x, title: e.target.value } : x))} /><Input {...D} aria-label={`Enlace de la fuente ${i + 1}`} placeholder="https:// (opcional)" value={s.url} className="!mt-0" onChange={(e) => set("sources", f.sources.map((x, j) => j === i ? { ...x, url: e.target.value } : x))} /><button type="button" disabled={locked} aria-label="Quitar fuente" onClick={() => set("sources", f.sources.filter((_, j) => j !== i))} className="grid size-10 shrink-0 place-items-center hover:text-rojo-texto"><Trash2 size={16} /></button></li>)}</ul> : <p className="text-gris">Indica de dónde sale la información. Los lectores ven esta lista al final.</p>}
          </Panel>
          {editor && <Panel title="Correcciones" actions={!locked && <Button small onClick={() => set("corrections", [...f.corrections, { date: toLocalInput(new Date().toISOString()).slice(0, 10), text: "" }])}><Plus size={16} />Agregar corrección</Button>}>
            {f.corrections.length ? <ul className="flex flex-col gap-2">{f.corrections.map((c, i) => <li key={i} className="flex flex-col gap-2 sm:flex-row"><Input {...D} type="date" aria-label="Fecha de la corrección" value={c.date} className="!mt-0 sm:!w-44" onChange={(e) => set("corrections", f.corrections.map((x, j) => j === i ? { ...x, date: e.target.value } : x))} /><Textarea {...D} rows={2} aria-label="Qué se corrigió" placeholder="Qué decía antes y qué es lo correcto" value={c.text} className="!mt-0" onChange={(e) => set("corrections", f.corrections.map((x, j) => j === i ? { ...x, text: e.target.value } : x))} /><button type="button" aria-label="Quitar corrección" onClick={() => set("corrections", f.corrections.filter((_, j) => j !== i))} className="grid size-10 shrink-0 place-items-center hover:text-rojo-texto"><Trash2 size={16} /></button></li>)}</ul> : <p className="text-gris">Si cambias un dato ya publicado, cuéntalo aquí. Se muestra en la noticia.</p>}
          </Panel>}
          <Panel title="Google y redes"><div className="flex flex-col gap-4">
            <Field label="Título para Google" hint={<>Si lo dejas vacío se usa el titular. <Count n={f.seo_title.length} max={60} /></>}><Input {...D} value={f.seo_title} maxLength={120} onChange={(e) => set("seo_title", e.target.value)} /></Field>
            <Field label="Descripción para Google" hint={<>Si la dejas vacía se usa la entradilla. <Count n={f.seo_description.length} max={155} /></>}><Textarea {...D} rows={2} value={f.seo_description} maxLength={320} onChange={(e) => set("seo_description", e.target.value)} /></Field>
            <Field label="Dirección (URL)" hint={live ? "Si la cambias, la dirección anterior redirige a la nueva." : "Se crea a partir del titular si la dejas vacía."}><Input {...D} value={f.slug} placeholder={articleSlug(f.title) || "titular-de-la-noticia"} maxLength={120} onChange={(e) => set("slug", e.target.value.toLowerCase().replace(/\s+/g, "-"))} /></Field>
            <div className="border border-linea p-4"><p className="text-sm text-gris">Así se vería en Google</p><p className="mt-1 text-lg font-semibold leading-snug">{f.seo_title || f.title || "Titular"}</p><p className="mt-1 text-sm leading-snug text-gris">{f.seo_description || f.subtitle || stripHtml(f.body_html).slice(0, 155) || "Descripción"}</p></div>
          </div></Panel>
          {revisions.length > 0 && <Panel title="Historial de cambios"><ul className="divide-y divide-linea" data-testid="historial">{revisions.map((r, i) => <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 py-2.5 text-[0.9375rem]"><span><strong className="font-semibold first-letter:uppercase">{r.action}</strong> por {r.who}, {fmtDateTime(r.created_at)}<span className="block text-sm text-gris">{r.title}</span></span>
            {editor && i > 0 && !locked && <ConfirmButton kind="plain" busy={busy} label="Restaurar" title="¿Restaurar esta versión?" text="El texto, las fotos y los datos vuelven a como estaban en ese momento. El estado de publicación no cambia y la versión actual queda en el historial." onConfirm={() => act(() => restoreRevision(meta!.id, r.id), null, () => { setDirty(false); setTimeout(() => window.location.reload(), 50); })} />}</li>)}</ul></Panel>}
        </div>

        <aside className="flex min-w-0 flex-col gap-5" aria-label="Datos de la noticia">
          <Panel title="Portada de la noticia"><div className="flex flex-col gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {cover ? <img src={cover.url} alt="" className="aspect-[16/10] w-full bg-humo object-cover" data-testid="portada-noticia" /> : <p className="border border-dashed border-black/45 p-6 text-center text-gris">Sin imagen. Con foto horizontal de 1200 px o más, Google Discover puede mostrarla.</p>}
            {!locked && <div className="flex gap-2"><Button small onClick={() => setPick("cover")}>{cover ? "Cambiar imagen" : "Elegir imagen"}</Button>{cover && <Button small kind="quiet" onClick={() => { setCover(null); set("cover_media_id", null); set("cover_alt", ""); set("cover_credit", ""); }}>Quitar</Button>}</div>}
            {cover && <><Field label="Pie de foto"><Textarea {...D} rows={2} value={f.cover_alt} maxLength={300} onChange={(e) => set("cover_alt", e.target.value)} /></Field><Field label="Crédito"><Input {...D} value={f.cover_credit} maxLength={200} onChange={(e) => set("cover_credit", e.target.value)} /></Field></>}
          </div></Panel>
          <Panel title="Clasificación"><div className="flex flex-col gap-4">
            <Field label="Categoría"><Select {...D} value={f.category_id ?? ""} onChange={(e) => set("category_id", e.target.value || null)}><option value="">Elige una categoría</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></Field>
            <TagInput value={f.tags} known={tags} disabled={locked} onChange={(t) => set("tags", t)} />
            <Field label="Departamento" hint="La noticia aparece también en Regiones."><Select {...D} value={f.department} onChange={(e) => set("department", e.target.value)}><option value="">Ninguno</option>{DEPARTMENTS.map((d) => <option key={d}>{d}</option>)}</Select></Field>
            <Field label="Ciudad o municipio"><Input {...D} value={f.city} maxLength={80} onChange={(e) => set("city", e.target.value)} /></Field>
            <Field label="Firma"><Input {...D} value={f.byline} maxLength={160} onChange={(e) => set("byline", e.target.value)} /></Field>
          </div></Panel>
          <Panel title="Video"><div className="flex flex-col gap-3">
            <Field label="Enlace del video" hint={f.video_url ? (video ? `Se muestra con el reproductor de ${PROVIDER_LABEL[video.provider]}.` : "Ese enlace no es un video compatible.") : "YouTube, TikTok, Instagram o Facebook."}><Input {...D} value={f.video_url} placeholder="https://" onChange={(e) => { set("video_url", e.target.value.trim()); const v = parseEmbed(e.target.value.trim()); if (v) set("video_vertical", v.vertical); }} /></Field>
            {!locked && <Button small className="self-start" onClick={() => setPick("video")}>Usar un video propio</Button>}
            {f.video_url && <Check {...D} label="Es vertical (9:16)" checked={f.video_vertical} onChange={(e) => set("video_vertical", e.target.checked)} />}
          </div></Panel>
          {editor && <Panel title="Difusión"><div className="flex flex-col gap-4">
            <Check {...D} label="Última hora" hint="Aparece en la franja roja del sitio." checked={f.is_breaking} onChange={(e) => set("is_breaking", e.target.checked)} />
            {f.is_breaking && <Field label="Mostrar hasta" hint="Vacío: hasta que la quites."><Input {...D} type="datetime-local" value={toLocalInput(f.breaking_until)} onChange={(e) => set("breaking_until", fromLocalInput(e.target.value))} /></Field>}
            <p className="text-sm text-gris">Para llevarla al carrusel, usa <Link href="/admin/portada" className="text-rojo-texto underline">Portada</Link>.</p>
            <Check {...D} label="Contenido patrocinado" hint="Se identifica como publicidad en todo el sitio." checked={f.is_sponsored} onChange={(e) => set("is_sponsored", e.target.checked)} />
            {f.is_sponsored && <Field label="Patrocinador"><Input {...D} value={f.sponsor_name} maxLength={120} onChange={(e) => set("sponsor_name", e.target.value)} /></Field>}
          </div></Panel>}
        </aside>
      </div>

      {!locked && <div className="fixed inset-x-0 bottom-0 z-40 border-t-4 border-black bg-white lg:left-[15rem]"><div className="mx-auto flex max-w-[84rem] flex-wrap items-center justify-end gap-2 px-4 py-2.5 lg:px-8">
        {meta && (editor || !live) && <span className="mr-auto"><ConfirmButton busy={busy} label="Eliminar" title="¿Eliminar esta noticia?" text="Sale del sitio y pasa a la papelera, desde donde un editor puede recuperarla." onConfirm={() => act(() => changeStatus(meta.id, "trash"), "Noticia enviada a la papelera", () => { setDirty(false); router.push("/admin/noticias"); })} /></span>}
        {editor && live && <Button disabled={busy} onClick={() => save("draft")}>Retirar</Button>}
        {editor && meta && status !== "archived" && <Button kind="quiet" disabled={busy} onClick={() => save("archive")}>Archivar</Button>}
        <Button disabled={busy} onClick={() => save()} kind={status === "published" ? "main" : "plain"}>{live ? "Guardar cambios" : "Guardar"}</Button>
        {status === "draft" && <Button disabled={busy} kind={editor ? "plain" : "main"} onClick={() => save("review")}>Enviar a revisión</Button>}
        {editor && status !== "published" && <Button disabled={busy} onClick={() => setSched(true)}>{status === "scheduled" ? "Cambiar fecha" : "Programar"}</Button>}
        {editor && status !== "published" && <Button kind="main" disabled={busy} onClick={() => save("publish")}>{status === "scheduled" ? "Publicar ya" : "Publicar"}</Button>}
      </div></div>}

      {sched && <Modal title="Programar publicación" onClose={() => setSched(false)}><Field label="Fecha y hora de Colombia" hint="Se publica sola a esa hora, aunque nadie tenga el panel abierto."><Input type="datetime-local" value={at} onChange={(e) => setAt(e.target.value)} /></Field>
        <div className="mt-5 flex justify-end gap-2"><Button onClick={() => setSched(false)}>Cancelar</Button><Button kind="main" disabled={!at} onClick={() => { const w = fromLocalInput(at)!; if (new Date(w) <= new Date()) return toast("Elige una fecha futura. Para publicar de inmediato usa Publicar.", true); setSched(false); save("publish", w); }}>Programar</Button></div></Modal>}
      {pick && <MediaPicker kind={pick === "video" ? "video" : "image"} query={ai?.image_query} onPick={picked} onClose={() => setPick(null)} />}
    </div>
  );
}
