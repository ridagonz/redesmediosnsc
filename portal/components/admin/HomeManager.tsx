"use client";
import { useEffect, useState, useTransition } from "react";
import { addBlock, deleteBlock, findArticles, reorder, saveBlock, saveCarousel, setBreaking } from "@/app/admin/actions";
import { fmtDateTime, fromLocalInput, toLocalInput } from "@/lib/format";
import type { HomeBlock } from "@/lib/types";
import { SortableList } from "./Sortable";
import { Button, Check, ConfirmButton, Input, Modal, Panel, Select, useAct, useToast } from "./ui";
export type Pick = { id: string; title: string; status: string; published_at: string; cover_url: string | null; category: { name: string } | null };
const LAYOUT = { lead_four: "Una grande y cuatro pequeñas", grid: "Cuadrícula", columns: "Columnas de titulares", feature: "Una destacada con lista", media: "Fotos grandes" };
const TYPE = { latest: "Automático: lo más reciente", most_read: "Automático: últimas 24 horas", category: "Categoría", regions: "Noticias con departamento", videos: "Videos verticales", social: "Enlaces a redes" };

function Finder({ title, taken, onPick, onClose }: { title: string; taken: string[]; onPick: (a: Pick) => void; onClose: () => void }) {
  const [q, setQ] = useState(""), [list, setList] = useState<Pick[] | null>(null), [, start] = useTransition(), toast = useToast();
  useEffect(() => { let on = true; const t = setTimeout(() => start(async () => { const r = await findArticles(q); if (!on) return; if (r.ok) setList(r.data as Pick[]); else toast(r.error, true); }), q ? 300 : 0); return () => { on = false; clearTimeout(t); }; }, [q, toast]);
  return <Modal title={title} onClose={onClose} wide><Input autoFocus aria-label="Buscar noticia publicada" placeholder="Buscar por titular" value={q} onChange={(e) => setQ(e.target.value)} />
    <ul className="mt-4 divide-y divide-linea">{list?.map((a) => <li key={a.id}><button type="button" disabled={taken.includes(a.id)} onClick={() => onPick(a)} className="flex w-full items-center gap-4 py-2.5 text-left hover:bg-humo disabled:opacity-45"><Thumb a={a} /><span className="leading-snug"><span className="font-semibold">{a.title}</span><span className="block text-sm text-gris">{taken.includes(a.id) ? "Ya está en la lista" : `${a.category?.name ?? ""}, ${fmtDateTime(a.published_at)}`}</span></span></button></li>)}</ul>
    {list?.length === 0 && <p className="mt-4">No hay noticias publicadas con ese titular.</p>}</Modal>;
}
/* eslint-disable-next-line @next/next/no-img-element */
const Thumb = ({ a }: { a: Pick }) => a.cover_url ? <img src={a.cover_url} alt="" className="h-12 w-20 shrink-0 bg-humo object-cover" /> : <span className="h-12 w-20 shrink-0 bg-black" />;

export function HomeManager({ admin, carousel, breaking, blocks: b0, categories }: { admin: boolean; carousel: Pick[]; breaking: (Pick & { breaking_until: string | null })[]; blocks: HomeBlock[]; categories: { id: string; name: string; kind: string }[] }) {
  const [five, setFive] = useState(carousel), [blocks, setBlocks] = useState(b0), [finder, setFinder] = useState<"car" | "brk" | null>(null), [cat, setCat] = useState("");
  const { act, busy } = useAct();
  useEffect(() => setFive(carousel), [carousel]);
  useEffect(() => setBlocks(b0), [b0]);
  const put = (l: Pick[], msg: string) => { setFive(l); act(() => saveCarousel(l.map((a) => a.id)), msg); };
  const free = categories.filter((c) => c.kind === "normal" && !blocks.some((b) => b.category_id === c.id));
  return <div className="grid grid-cols-[minmax(0,1fr)] gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
    <div className="flex flex-col gap-5">
      <Panel title="Carrusel principal" actions={five.length < 5 && <Button small kind="main" disabled={busy} onClick={() => setFinder("car")}>Agregar noticia</Button>}>
        <p className="mb-4 text-[0.9375rem] text-gris">Arrastra para ordenar. Los espacios libres se llenan con las noticias más recientes, sin repetir.</p>
        <div data-testid="carrusel-admin"><SortableList items={five} label={(a) => a.title} onChange={(l) => put(l, "Orden del carrusel guardado")}>{(a, i) => <div className="flex items-center gap-3"><span className="w-4 font-extrabold">{i + 1}</span><Thumb a={a} /><span className="min-w-0 flex-1 font-semibold leading-snug">{a.title}{!["published", "scheduled"].includes(a.status) && <span className="block text-sm text-rojo-texto">No está publicada: no se muestra.</span>}</span><Button small kind="quiet" disabled={busy} aria-label={`Quitar ${a.title} del carrusel`} onClick={() => put(five.filter((x) => x.id !== a.id), "Quitada del carrusel")}>Quitar</Button></div>}</SortableList></div>
        {five.length < 5 && <p className="mt-3 border border-dashed border-black/45 p-3 text-sm text-gris">{5 - five.length === 1 ? "1 espacio se llena" : `${5 - five.length} espacios se llenan`} de forma automática.</p>}
      </Panel>
      <Panel title="Última hora" actions={<Button small kind="main" disabled={busy} onClick={() => setFinder("brk")}>Agregar noticia</Button>}>
        {breaking.length ? <ul className="flex flex-col gap-2" data-testid="ultima-hora-admin">{breaking.map((a) => { const over = a.breaking_until && new Date(a.breaking_until) < new Date(); return <li key={a.id} className="border border-linea p-3"><p className="font-semibold leading-snug">{a.title}</p>{over && <p className="text-sm text-rojo-texto">Venció: ya no aparece en la franja.</p>}<div className="mt-2 flex flex-wrap items-end gap-2"><label className="text-sm">Mostrar hasta<Input type="datetime-local" defaultValue={toLocalInput(a.breaking_until)} onBlur={(e) => { if (e.target.value !== toLocalInput(a.breaking_until)) act(() => setBreaking(a.id, true, fromLocalInput(e.target.value)), "Vigencia guardada"); }} /></label><Button small disabled={busy} onClick={() => act(() => setBreaking(a.id, false, null), "Quitada de última hora")}>Quitar</Button></div></li>; })}</ul> : <p className="text-gris">La franja roja está oculta porque no hay noticias marcadas como última hora.</p>}
      </Panel>
    </div>
    <Panel title="Secciones de la portada">
      {!admin && <p className="mb-3 text-gris">Solo un administrador cambia las secciones.</p>}
      <fieldset className="min-w-0" disabled={!admin}><SortableList items={blocks} label={(b) => b.title} onChange={(l) => { if (!admin) return; setBlocks(l); act(() => reorder("home_blocks", l.map((b) => b.id)), "Orden de la portada guardado"); }}>{(b) => <div className={`flex flex-col gap-2 ${b.enabled ? "" : "opacity-60"}`}>
        <div className="flex items-center gap-3"><Input aria-label="Título de la sección" defaultValue={b.title} className="!mt-0 font-semibold" onBlur={(e) => { const v = e.target.value.trim(); if (v !== b.title) act(() => saveBlock(b.id, { title: v }), "Título guardado"); }} /><Check label="Visible" checked={b.enabled} onChange={(e) => { const enabled = e.target.checked; setBlocks(blocks.map((x) => x.id === b.id ? { ...x, enabled } : x)); act(() => saveBlock(b.id, { enabled }), enabled ? "Sección visible" : "Sección oculta"); }} /></div>
        <div className="flex flex-wrap items-center gap-2 text-sm text-gris"><span>{b.type === "category" ? `Categoría ${categories.find((c) => c.id === b.category_id)?.name ?? ""}` : TYPE[b.type]}</span>{b.type === "category" && <><Select aria-label="Diseño" value={b.layout} className="!mt-0 !w-auto text-sm" onChange={(e) => { const layout = e.target.value as HomeBlock["layout"]; setBlocks(blocks.map((x) => x.id === b.id ? { ...x, layout } : x)); act(() => saveBlock(b.id, { layout }), "Diseño guardado"); }}>{Object.entries(LAYOUT).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>{admin && <ConfirmButton kind="quiet" busy={busy} label="Quitar sección" title="¿Quitar esta sección?" text="La categoría y sus noticias se conservan. Puedes volver a agregarla." onConfirm={() => act(() => deleteBlock(b.id), "Sección quitada")} />}</>}</div></div>}</SortableList>
      {admin && free.length > 0 && <div className="mt-4 flex gap-2"><Select aria-label="Categoría para agregar" value={cat} className="!mt-0" onChange={(e) => setCat(e.target.value)}><option value="">Agregar sección de…</option>{free.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select><Button disabled={!cat || busy} onClick={() => act(() => addBlock(cat), "Sección agregada", () => setCat(""))}>Agregar</Button></div>}</fieldset>
    </Panel>
    {finder && <Finder title={finder === "car" ? "Agregar al carrusel" : "Marcar como última hora"} taken={(finder === "car" ? five : breaking).map((a) => a.id)} onClose={() => setFinder(null)} onPick={(a) => { setFinder(null); if (finder === "car") put([...five, a], "Agregada al carrusel"); else act(() => setBreaking(a.id, true, null), "Agregada a última hora"); }} />}
  </div>;
}
