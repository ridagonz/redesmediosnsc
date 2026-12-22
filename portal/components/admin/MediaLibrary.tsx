"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { deleteMedia, updateMedia } from "@/app/admin/actions";
import { fmtDate } from "@/lib/format";
import { RIGHTS_LABEL, type Media } from "@/lib/types";
import { Uploader } from "./MediaPicker";
import { Button, ConfirmButton, Field, Input, Modal, Panel, Select, useAct } from "./ui";
import { btn } from "./estilos";
export function MediaLibrary({ items, kind, q, page, pages, editor, userId }: { items: Media[]; kind: "image" | "video"; q: string; page: number; pages: number; editor: boolean; userId: string }) {
  const [up, setUp] = useState(false), [sel, setSel] = useState<Media | null>(null), { act, busy } = useAct(), router = useRouter();
  const mine = sel && (editor || sel.uploaded_by === userId);
  const href = (p: number) => `/admin/multimedia?tipo=${kind}${q ? `&q=${encodeURIComponent(q)}` : ""}&pagina=${p}`;
  return <>
    <div className="mb-4 flex flex-wrap items-center gap-2"><Link href="/admin/multimedia" aria-current={kind === "image" ? "page" : undefined} className={`${btn()} aria-[current=page]:!bg-black aria-[current=page]:text-white`}>Imágenes</Link><Link href="/admin/multimedia?tipo=video" aria-current={kind === "video" ? "page" : undefined} className={`${btn()} aria-[current=page]:!bg-black aria-[current=page]:text-white`}>Videos</Link>
      <form className="flex min-w-60 flex-1 gap-2"><input type="hidden" name="tipo" value={kind} /><Input name="q" defaultValue={q} aria-label="Buscar en Multimedia" placeholder="Descripción o crédito" className="!mt-0" /><Button type="submit">Buscar</Button></form><Button kind="main" onClick={() => setUp(!up)}>{kind === "image" ? "Subir imagen" : "Subir video"}</Button></div>
    {up && <Panel className="mb-5"><Uploader kind={kind} onDone={() => { setUp(false); router.refresh(); }} /></Panel>}
    {items.length ? <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5" data-testid="biblioteca">{items.map((m) => <li key={m.id}><button type="button" onClick={() => setSel(m)} className="group block w-full text-left text-sm leading-snug">{m.kind === "image" ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={m.url} alt="" loading="lazy" className="aspect-[4/3] w-full bg-linea object-cover ring-rojo group-hover:ring-4" /> : <video src={m.url} muted preload="metadata" className="aspect-[4/3] w-full bg-black object-contain" />}<span className="mt-1.5 line-clamp-2 font-semibold">{m.alt}</span><span className="text-gris">{m.credit}</span></button></li>)}</ul>
      : <p className="border border-linea bg-white p-8">{q ? "Ningún archivo coincide con la búsqueda." : "Todavía no hay archivos. Sube el primero."}</p>}
    {pages > 1 && <nav aria-label="Páginas" className="mt-6 flex justify-between">{page > 1 ? <Link className={btn()} href={href(page - 1)}>Más recientes</Link> : <span />}<span>Página {page} de {pages}</span>{page < pages ? <Link className={btn()} href={href(page + 1)}>Más antiguos</Link> : <span />}</nav>}
    {sel && <Modal wide title="Detalle del archivo" onClose={() => setSel(null)}><div className="grid gap-5 sm:grid-cols-2"><div>{sel.kind === "image" ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={sel.url} alt={sel.alt} className="w-full bg-humo" /> : <video src={sel.url} controls className="max-h-[60vh] w-full bg-black" />}<p className="mt-2 text-sm text-gris">{sel.width && `${sel.width} × ${sel.height} px, `}{Math.max(1, Math.round((sel.bytes ?? 0) / 1024)).toLocaleString("es-CO")} KB, subido el {fmtDate(sel.created_at)}</p></div>
      <form className="flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); const f = Object.fromEntries(new FormData(e.currentTarget)); act(() => updateMedia(sel.id, f), "Datos guardados", () => setSel(null)); }}><fieldset disabled={!mine} className="flex flex-col gap-3">
        <Field label="Descripción"><Input name="alt" defaultValue={sel.alt} /></Field><Field label="Crédito"><Input name="credit" defaultValue={sel.credit} /></Field><Field label="Derechos de uso"><Select name="rights" defaultValue={sel.rights}>{Object.entries(RIGHTS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Field><Field label="Enlace de origen" hint="Página donde consta la autorización o licencia."><Input name="source_url" defaultValue={sel.source_url ?? ""} /></Field></fieldset>
        <p className="text-sm text-gris">El cambio aplica a los usos nuevos. En las noticias ya creadas, edita el pie de foto en la noticia.</p>
        <div className="flex justify-between gap-2">{editor ? <ConfirmButton busy={busy} label="Eliminar" title="¿Eliminar este archivo?" text="Si alguna noticia o pauta lo usa, no se elimina y te avisamos." onConfirm={() => act(() => deleteMedia(sel.id), "Archivo eliminado", () => setSel(null))} /> : <span />}{mine && <Button type="submit" kind="main" disabled={busy}>Guardar</Button>}</div></form></div></Modal>}
  </>;
}
