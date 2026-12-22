import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { slugify } from "@/lib/slug";
import { UserError } from "./auth";
import { check } from "./result";
export const CategoryInput = z.object({ name: z.string().trim().min(2).max(60), slug: z.string().max(60).optional(), description: z.string().trim().max(300).nullable().optional(), show_in_menu: z.boolean().optional() });
export async function saveCategory(db: SupabaseClient, raw: unknown, id?: string) {
  const p = (id ? CategoryInput.partial() : CategoryInput).safeParse(raw);
  if (!p.success) throw new UserError("El nombre de la categoría debe tener entre 2 y 60 caracteres.");
  const row: Record<string, unknown> = { ...p.data };
  if (p.data.slug || !id) { row.slug = slugify(p.data.slug || p.data.name || ""); if (!row.slug) throw new UserError("La dirección de la categoría no es válida."); }
  else delete row.slug;
  if (!id) { const last = check(await db.from("categories").select("position").order("position", { ascending: false }).limit(1).maybeSingle()); row.position = (last?.position ?? 0) + 10; }
  const saved = check(await (id ? db.from("categories").update(row).eq("id", id) : db.from("categories").insert(row)).select("*").maybeSingle());
  if (!saved) throw new UserError("La categoría no existe o no tienes permiso.", 404);
  return saved;
}
