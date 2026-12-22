"use client";
import { useEffect, useState } from "react";
import { deleteCategory, reorder, saveCategory } from "@/app/admin/actions";
import { plural } from "@/lib/format";
import { slugify } from "@/lib/slug";
import type { Category } from "@/lib/types";
import { SortableList } from "./Sortable";
import { Button, Check, Field, Input, Modal, Select, Textarea, useAct } from "./ui";
type Cat = Category & { count: number };
export function CategoryManager({ items: i0 }: { items: Cat[] }) {
  const [items, setItems] = useState(i0), [edit, setEdit] = useState<Partial<Cat> | null>(null), [del, setDel] = useState<Cat | null>(null), [to, setTo] = useState("");
  const { act, busy } = useAct();
  useEffect(() => setItems(i0), [i0]);
  return <div className="max-w-3xl">
    <Button kind="main" className="mb-4" onClick={() => setEdit({ name: "", slug: "", description: "", show_in_menu: true })}>Crear categoría</Button>
    <SortableList items={items} label={(c) => c.name} onChange={(l) => { setItems(l); act(() => reorder("categories", l.map((c) => c.id)), "Orden guardado"); }}>{(c) => <div className="flex flex-wrap items-center justify-between gap-2"><span><strong>{c.name}</strong><span className="block text-sm text-gris">/{c.slug}, {plural(c.count, "noticia", "noticias")}{!c.show_in_menu && ", fuera del menú"}</span></span>
      <span className="flex gap-2"><Button small onClick={() => setEdit(c)}>Editar</Button>{c.kind === "normal" && <Button small kind="danger" onClick={() => { setTo(""); setDel(c); }}>Eliminar</Button>}</span></div>}</SortableList>
    {edit && <Modal title={edit.id ? "Editar categoría" : "Crear categoría"} onClose={() => setEdit(null)}><form className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); act(() => saveCategory(edit.id ?? null, { name: edit.name, slug: edit.slug || slugify(edit.name ?? ""), description: edit.description || null, show_in_menu: edit.show_in_menu }), edit.id ? "Categoría guardada" : "Categoría creada", () => setEdit(null)); }}>
      <Field label="Nombre"><Input value={edit.name} maxLength={60} required onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></Field>
      <Field label="Dirección (URL)" hint={edit.id ? "Cambiarla rompe los enlaces compartidos a esta sección." : "Se crea a partir del nombre si la dejas vacía."}><Input value={edit.slug} placeholder={slugify(edit.name ?? "")} onChange={(e) => setEdit({ ...edit, slug: e.target.value })} /></Field>
      <Field label="Descripción" hint="Se muestra en la página de la sección y en Google."><Textarea rows={2} maxLength={300} value={edit.description ?? ""} onChange={(e) => setEdit({ ...edit, description: e.target.value })} /></Field>
      <Check label="Mostrar en el menú" checked={edit.show_in_menu} onChange={(e) => setEdit({ ...edit, show_in_menu: e.target.checked })} />
      <div className="flex justify-end gap-2"><Button onClick={() => setEdit(null)}>Cancelar</Button><Button type="submit" kind="main" disabled={busy}>{edit.id ? "Guardar" : "Crear"}</Button></div></form></Modal>}
    {del && <Modal title={`¿Eliminar ${del.name}?`} onClose={() => setDel(null)}>
      {del.count > 0 ? <Field label={`Mover ${plural(del.count, "noticia", "noticias")} a`} hint="Incluye borradores y papelera. Las noticias conservan su dirección."><Select value={to} onChange={(e) => setTo(e.target.value)}><option value="">Elige una categoría</option>{items.filter((c) => c.id !== del.id && c.kind !== "video").map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></Field> : <p>No tiene noticias. También se quita su sección de la portada.</p>}
      <div className="mt-5 flex justify-end gap-2"><Button onClick={() => setDel(null)}>Cancelar</Button><Button kind="danger" disabled={busy || (del.count > 0 && !to)} onClick={() => act(() => deleteCategory(del.id, to || null), "Categoría eliminada", () => setDel(null))}>{del.count ? "Mover y eliminar" : "Eliminar"}</Button></div></Modal>}
  </div>;
}
