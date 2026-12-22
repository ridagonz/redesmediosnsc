"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { importArticle } from "@/app/admin/actions";
import type { Duplicate } from "@/lib/import/pipeline";
import { STATUS_LABEL, type Status } from "@/lib/types";
import { Button, Field, Input, Panel, Textarea } from "./ui";
export function Importer() {
  const [url, setUrl] = useState(""), [text, setText] = useState(""), [source, setSource] = useState(""), [note, setNote] = useState("");
  const [paste, setPaste] = useState(false), [err, setErr] = useState(""), [dup, setDup] = useState<{ similar: Duplicate[]; reason: string } | null>(null);
  const [busy, start] = useTransition(), router = useRouter();
  const go = (force = false) => { setErr(""); setDup(null); start(async () => {
    try {
      const r = await importArticle({ url, text: paste ? text : "", source_name: source, note, force });
      if (!r.ok) return setErr(r.error);
      if (r.data.status === "duplicate") return setDup(r.data);
      router.push(`/admin/noticias/${r.data.article.id}`);
    } catch { setErr("La conexión se cortó antes de terminar. Revisa en Noticias si el borrador alcanzó a crearse."); }
  }); };
  return <div className="grid max-w-5xl gap-5 lg:grid-cols-[minmax(0,1fr)_19rem]">
    <Panel><form className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); go(); }}>
      <Field label="Enlace"><Input type="url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://" required={!paste} /></Field>
      {paste ? <><Field label="Texto de la fuente" hint={`${text.length.toLocaleString("es-CO")} de 40.000 caracteres`}><Textarea rows={10} value={text} maxLength={40000} onChange={(e) => setText(e.target.value)} required /></Field><Field label="Quién lo publica" hint="Medio, entidad o cuenta de origen."><Input value={source} onChange={(e) => setSource(e.target.value)} /></Field><Button kind="quiet" small className="self-start" onClick={() => setPaste(false)}>Usar solo el enlace</Button></>
        : <Button small className="self-start" onClick={() => setPaste(true)}>Pegar el texto manualmente</Button>}
      <Field label="Indicaciones para la redacción" hint="Opcional. Por ejemplo: enfocar en el impacto para Riohacha."><Input value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} /></Field>
      {err && <div role="alert" className="border-l-8 border-rojo pl-4 font-semibold leading-snug text-rojo-texto">{err}</div>}
      {dup && <div role="alert" className="border-l-8 border-ambar bg-humo p-4" data-testid="duplicado"><p className="font-bold">{dup.reason}</p><ul className="mt-2 flex flex-col gap-1.5">{dup.similar.map((d) => <li key={d.id}><Link href={`/admin/noticias/${d.id}`} className="text-rojo-texto underline">{d.title}</Link> <span className="text-sm text-gris">({STATUS_LABEL[d.status as Status]})</span></li>)}</ul><Button small className="mt-3" disabled={busy} onClick={() => go(true)}>Crear de todas formas</Button></div>}
      <Button type="submit" kind="main" disabled={busy}>{busy ? "Leyendo la fuente y redactando…" : "Crear borrador"}</Button>
      {busy && <p role="status" className="text-sm text-gris">Puede tardar uno o dos minutos. No cierres esta página.</p>}
    </form></Panel>
    <Panel title="Qué hace y qué no"><ul className="flex list-disc flex-col gap-2 pl-5 text-[0.9375rem] leading-snug"><li>Lee solo páginas públicas y respeta las que prohíben el acceso automático.</li><li>Instagram, Facebook y TikTok suelen bloquear la lectura: pega el texto de la publicación.</li><li>No copia el artículo ni sus fotos. La imagen la eliges tú.</li><li>Compara cifras, nombres y citas con la fuente, y te avisa lo que no coincide.</li></ul></Panel>
  </div>;
}
