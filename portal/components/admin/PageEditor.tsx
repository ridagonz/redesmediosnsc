"use client";
import { useEffect, useState } from "react";
import { savePage } from "@/app/admin/actions";
import { PageTitle } from "./PageTitle";
import { RichEditor } from "./RichEditor";
import { Button, Field, Input, Panel, Textarea, useAct } from "./ui";
import { btn } from "./estilos";
type P = { slug: string; title: string; body_html: string; meta_description: string };
export function PageEditor({ p }: { p: P }) {
  const [f, setF] = useState(p), [dirty, setDirty] = useState(false), { act, busy } = useAct();
  const set = (o: Partial<P>) => { setF((x) => ({ ...x, ...o })); setDirty(true); };
  useEffect(() => { if (!dirty) return; const h = (e: BeforeUnloadEvent) => e.preventDefault(); addEventListener("beforeunload", h); return () => removeEventListener("beforeunload", h); }, [dirty]);
  return <div className="max-w-4xl"><PageTitle title={p.title}><a href={`/${p.slug}`} target="_blank" className={btn("quiet")}>Ver página</a><Button kind="main" disabled={busy} onClick={() => act(() => savePage(p.slug, { title: f.title, body_html: f.body_html, meta_description: f.meta_description }), "Página guardada", () => setDirty(false))}>{busy ? "Guardando…" : "Guardar"}</Button></PageTitle>
    <Panel><div className="flex flex-col gap-4"><Field label="Título"><Input value={f.title} onChange={(e) => set({ title: e.target.value })} /></Field><Field label="Descripción para Google"><Textarea rows={2} maxLength={320} value={f.meta_description} onChange={(e) => set({ meta_description: e.target.value })} /></Field><RichEditor label="Contenido de la página" value={p.body_html} onChange={(body_html) => set({ body_html })} /></div></Panel></div>;
}
