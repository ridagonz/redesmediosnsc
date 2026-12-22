"use client";
import Link from "next/link";
import { changeStatus, destroyArticle } from "@/app/admin/actions";
import type { Status } from "@/lib/types";
import { Button, ConfirmButton, useAct } from "./ui";
import { btn } from "./estilos";
export function RowActions({ a, editor, admin, own }: { a: { id: string; title: string; slug: string; status: Status; live: boolean; trashed: boolean }; editor: boolean; admin: boolean; own: boolean }) {
  const { act, busy } = useAct();
  const canTrash = editor || (own && ["draft", "review"].includes(a.status));
  if (a.trashed) return <div className="flex shrink-0 flex-wrap gap-2">
    {editor && <Button small disabled={busy} onClick={() => act(() => changeStatus(a.id, "restore"), "Recuperada como borrador")}>Recuperar</Button>}
    {admin && <ConfirmButton busy={busy} label="Eliminar definitivamente" title="¿Eliminar definitivamente?" text={`«${a.title}» y su historial se borran para siempre.`} onConfirm={() => act(() => destroyArticle(a.id), "Noticia eliminada definitivamente")} />}</div>;
  return <div className="flex shrink-0 flex-wrap gap-2">
    {a.live && <a href={`/noticia/${a.slug}`} target="_blank" rel="noopener" className={btn("quiet", true)}>Ver</a>}
    <Link href={`/admin/noticias/${a.id}`} className={btn("plain", true)}>Editar</Link>
    {editor && ["draft", "review", "archived"].includes(a.status) && <Button small kind="main" disabled={busy} onClick={() => act(() => changeStatus(a.id, "publish"), "Noticia publicada")}>Publicar</Button>}
    {editor && ["published", "scheduled"].includes(a.status) && <Button small disabled={busy} onClick={() => act(() => changeStatus(a.id, "draft"), "Retirada del sitio. Quedó como borrador")}>Retirar</Button>}
    {canTrash && <ConfirmButton busy={busy} label="Eliminar" title="¿Eliminar esta noticia?" text={`«${a.title}» sale del sitio y pasa a la papelera, desde donde un editor puede recuperarla.`} onConfirm={() => act(() => changeStatus(a.id, "trash"), "Noticia enviada a la papelera")} />}</div>;
}
