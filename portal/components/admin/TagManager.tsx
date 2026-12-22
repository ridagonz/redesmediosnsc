"use client";
import { useState } from "react";
import { deleteTag, saveTag } from "@/app/admin/actions";
import { plural } from "@/lib/format";
import { ConfirmButton, Input, useAct } from "./ui";
export function TagManager({ items }: { items: { id: string; name: string; count: number }[] }) {
  const [q, setQ] = useState(""), { act, busy } = useAct();
  if (!items.length) return <p className="border border-linea bg-white p-8">Todavía no hay etiquetas. Agrégalas al escribir una noticia.</p>;
  return <div className="max-w-3xl"><Input aria-label="Buscar etiqueta" placeholder="Buscar" value={q} onChange={(e) => setQ(e.target.value)} className="mb-3" />
    <ul className="divide-y divide-linea border border-linea bg-white">{items.filter((t) => t.name.toLowerCase().includes(q.toLowerCase())).map((t) => <li key={t.id} className="flex items-center gap-3 p-2.5"><Input aria-label={`Nombre de la etiqueta ${t.name}`} defaultValue={t.name} className="!mt-0" onBlur={(e) => { const v = e.target.value.trim(); if (v && v !== t.name) act(() => saveTag(t.id, v), "Etiqueta guardada"); }} /><span className="w-28 shrink-0 text-sm text-gris">{plural(t.count, "noticia", "noticias")}</span><ConfirmButton busy={busy} label="Eliminar" title={`¿Eliminar «${t.name}»?`} text="Se quita de todas las noticias. Las noticias no cambian." onConfirm={() => act(() => deleteTag(t.id), "Etiqueta eliminada")} /></li>)}</ul></div>;
}
