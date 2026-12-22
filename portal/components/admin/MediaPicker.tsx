"use client";
import { useCallback, useEffect, useState, useTransition } from "react";
import { Upload } from "lucide-react";
import { finishUpload, findFreeImages, listMedia, takeFreeImage } from "@/app/admin/actions";
import type { FreeImage } from "@/lib/import/images";
import { browserDb } from "@/lib/supabase/browser";
import { RIGHTS_LABEL, type Media } from "@/lib/types";
import { Button, Field, Input, Modal, Select, useToast } from "./ui";

const MAX = 50 * 1024 * 1024;
const measureVideo = (file: File) => new Promise<{ width?: number; height?: number }>((ok) => {
  const v = document.createElement("video"), url = URL.createObjectURL(file);
  const end = (r: object) => { URL.revokeObjectURL(url); ok(r); };
  v.preload = "metadata"; v.onloadedmetadata = () => end({ width: v.videoWidth, height: v.videoHeight }); v.onerror = () => end({}); v.src = url;
});

export function Uploader({ kind, onDone }: { kind: "image" | "video"; onDone: (m: Media) => void }) {
  const [file, setFile] = useState<File | null>(null);
  const [f, setF] = useState({ alt: "", credit: "", rights: "propia", source_url: "" });
  const [step, setStep] = useState("");
  const toast = useToast();
  const noun = kind === "image" ? "imagen" : "video";
  const send = async () => {
    if (!file) return;
    if (file.size > MAX) return toast("El archivo supera 50 MB. Comprímelo o publica el video en YouTube y pega el enlace.", true);
    if (f.alt.trim().length < 3 || f.credit.trim().length < 2) return toast(`Completa la descripción y el crédito de la ${noun === "video" ? "pieza" : noun}.`, true);
    setStep("Subiendo…");
    try {
      const db = browserDb();
      const { data } = await db.auth.getUser();
      const ext = (file.name.match(/\.(\w{2,5})$/)?.[1] ?? file.type.split("/")[1]).toLowerCase();
      const path = `entrada/${data.user!.id}/${crypto.randomUUID()}.${ext}`;
      const up = await db.storage.from("media").upload(path, file, { contentType: file.type, cacheControl: "31536000" });
      if (up.error) throw new Error(/mime|type/i.test(up.error.message) ? "Formato no admitido. Usa JPG, PNG, WebP, AVIF, MP4 o WebM." : "La subida falló. Revisa tu conexión y vuelve a intentarlo.");
      setStep(kind === "image" ? "Optimizando…" : "Registrando…");
      const r = await finishUpload(path, file.name, f, kind === "video" ? await measureVideo(file) : {});
      if (!r.ok) throw new Error(r.error);
      toast(kind === "image" ? "Imagen guardada" : "Video guardado"); setFile(null); setF({ ...f, alt: "", source_url: "" }); onDone(r.data);
    } catch (e) { toast(e instanceof Error ? e.message : "La subida falló.", true); }
    setStep("");
  };
  return (
    <div className="grid gap-4 sm:grid-cols-2" data-testid={`subir-${kind}`}>
      <Field label={`Archivo de ${noun}`} hint={kind === "image" ? "JPG, PNG, WebP o AVIF. Se convierte y ajusta de forma automática." : "MP4 o WebM de hasta 50 MB."} className="sm:col-span-2">
        <Input type="file" accept={kind === "image" ? "image/jpeg,image/png,image/webp,image/avif" : "video/mp4,video/webm,video/quicktime"} onChange={(e) => setFile(e.target.files?.[0] ?? null)} /></Field>
      <Field label="Descripción" hint="Qué se ve. La usan los lectores de pantalla y Google." className="sm:col-span-2"><Input value={f.alt} maxLength={300} onChange={(e) => setF({ ...f, alt: e.target.value })} /></Field>
      <Field label="Crédito" hint="Autor, agencia o entidad."><Input value={f.credit} maxLength={200} onChange={(e) => setF({ ...f, credit: e.target.value })} /></Field>
      <Field label="Derechos de uso"><Select value={f.rights} onChange={(e) => setF({ ...f, rights: e.target.value })}>{Object.entries(RIGHTS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Field>
      <div className="sm:col-span-2"><Button kind="main" disabled={!file || Boolean(step)} onClick={send}><Upload size={17} />{step || `Subir ${noun}`}</Button></div>
    </div>
  );
}

function FreeSearch({ query, onDone }: { query: string; onDone: (m: Media) => void }) {
  const [q, setQ] = useState(query), [list, setList] = useState<FreeImage[] | null>(null), [sel, setSel] = useState<FreeImage | null>(null), [alt, setAlt] = useState("");
  const [busy, start] = useTransition(), toast = useToast();
  const go = () => start(async () => { const r = await findFreeImages(q); if (r.ok) { setList(r.data); setSel(null); } else toast(r.error, true); });
  return <div>
    <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); go(); }}><Input aria-label="Buscar imágenes libres" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Congreso de Colombia" className="!mt-0" /><Button type="submit" kind="main" disabled={busy}>{busy ? "Buscando…" : "Buscar"}</Button></form>
    <p className="mt-2 text-sm text-gris">Imágenes con licencia que permite uso comercial (Openverse). El crédito se agrega solo. Abre la página original y confirma la licencia antes de publicar.</p>
    {sel ? <div className="mt-4 grid gap-4 sm:grid-cols-2">{/* eslint-disable-next-line @next/next/no-img-element */}<img src={sel.thumb} alt="" className="w-full" />
      <div className="flex flex-col gap-3"><p className="font-semibold">{sel.credit}</p><a href={sel.page} target="_blank" rel="noopener" className="text-rojo-texto underline">Ver página original y licencia</a><Field label="Descripción de la imagen"><Input value={alt} onChange={(e) => setAlt(e.target.value)} /></Field>
        <div className="flex gap-2"><Button onClick={() => setSel(null)}>Volver</Button><Button kind="main" disabled={busy || alt.trim().length < 3} onClick={() => start(async () => { const r = await takeFreeImage(sel, alt); if (r.ok) { toast("Imagen guardada"); onDone(r.data); } else toast(r.error, true); })}>Usar esta imagen</Button></div></div></div>
      : <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">{list?.map((i) => <button key={i.id} type="button" onClick={() => { setSel(i); setAlt(i.title); }} className="text-left text-xs hover:opacity-80">{/* eslint-disable-next-line @next/next/no-img-element */}<img src={i.thumb} alt={i.title} className="aspect-[4/3] w-full bg-humo object-cover" />{i.credit}</button>)}</div>}
    {list?.length === 0 && <p className="mt-4">No hay resultados. Prueba en inglés o con un término más general.</p>}
  </div>;
}

export function MediaPicker({ kind, onPick, onClose, query = "" }: { kind: "image" | "video"; onPick: (m: Media) => void; onClose: () => void; query?: string }) {
  const [tab, setTab] = useState<"lib" | "up" | "free">("lib"), [q, setQ] = useState(""), [list, setList] = useState<Media[] | null>(null);
  const toast = useToast();
  const load = useCallback(async (term: string) => { const r = await listMedia(kind, term); if (r.ok) setList(r.data); else toast(r.error, true); }, [kind, toast]);
  useEffect(() => { void load(""); }, [load]);
  const tabs = [["lib", "Multimedia"], ["up", kind === "image" ? "Subir imagen" : "Subir video"], ...(kind === "image" ? [["free", "Imágenes libres"]] : [])] as ["lib" | "up" | "free", string][];
  return (
    <Modal wide title={kind === "image" ? "Elegir imagen" : "Elegir video"} onClose={onClose}>
      <div role="tablist" className="mb-5 flex gap-1 border-b border-linea">{tabs.map(([k, l]) => <button key={k} role="tab" type="button" aria-selected={tab === k} onClick={() => setTab(k)} className="border-b-4 border-transparent px-4 py-2.5 font-semibold aria-selected:border-rojo">{l}</button>)}</div>
      {tab === "up" && <Uploader kind={kind} onDone={onPick} />}
      {tab === "free" && <FreeSearch query={query} onDone={onPick} />}
      {tab === "lib" && <>
        <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); void load(q); }}><Input aria-label="Buscar en Multimedia" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar por descripción o crédito" className="!mt-0" /><Button type="submit">Buscar</Button></form>
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">{list?.map((m) => <button key={m.id} type="button" onClick={() => onPick(m)} className="group text-left text-[0.8125rem] leading-snug" data-testid="elegir-medio">
          {m.kind === "image" ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={m.url} alt="" loading="lazy" className="aspect-[4/3] w-full bg-humo object-cover ring-rojo group-hover:ring-4" /> : <video src={m.url} muted preload="metadata" className="aspect-[4/3] w-full bg-black object-contain ring-rojo group-hover:ring-4" />}
          <span className="mt-1 line-clamp-2 block">{m.alt}</span><span className="text-gris">{m.credit}</span></button>)}</div>
        {list?.length === 0 && <p className="py-6">No hay archivos con esa búsqueda. Sube uno nuevo en la pestaña de al lado.</p>}</>}
    </Modal>
  );
}
