import { api, json } from "@/lib/server/api";
import { UserError } from "@/lib/server/auth";
import { saveCategory } from "@/lib/server/categories";
import { refreshSite } from "@/lib/server/refresh";
import { check } from "@/lib/server/result";
import { isUuid } from "@/lib/http";
type P = { id: string };
const uuid = (id: string) => { if (!isUuid(id)) throw new UserError("Identificador no válido."); return id; };
export const PATCH = api<P>("categories:write", async (req, { db }, { id }) => { const c = await saveCategory(db, await json(req), uuid(id)); refreshSite(); return c; });
/** ?reassign_to=<id o slug> es obligatorio cuando la categoría tiene noticias. */
export const DELETE = api<P>("categories:write", async (req, { db }, { id }) => {
  const ref = new URL(req.url).searchParams.get("reassign_to");
  const to = ref && (check(await db.from("categories").select("id").eq(isUuid(ref) ? "id" : "slug", ref).maybeSingle())?.id as string | undefined);
  if (ref && !to) throw new UserError(`La categoría de destino "${ref}" no existe.`);
  const moved = check(await db.rpc("delete_category", { target: uuid(id), reassign_to: to || null }));
  refreshSite();
  return { deleted: true, moved };
});
