import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { userDb } from "@/lib/supabase/server";
import type { Role } from "@/lib/types";

export type Me = { id: string; email: string; full_name: string; role: Role };

/** Usuario del panel. getUser() valida la sesión contra Supabase, no solo la cookie. */
export const getMe = cache(async (): Promise<Me | null> => {
  const db = await userDb();
  const { data } = await db.auth.getUser();
  if (!data.user) return null;
  const { data: p } = await db.from("profiles").select("full_name,role,active").eq("id", data.user.id).maybeSingle();
  return p?.active ? { id: data.user.id, email: data.user.email ?? "", full_name: p.full_name, role: p.role } : null;
});
const RANK: Record<Role, number> = { redactor: 1, editor: 2, admin: 3 };
export const can = (me: Pick<Me, "role">, min: Role) => RANK[me.role] >= RANK[min];

/** Para páginas: redirige si no hay sesión o el rol no alcanza. */
export async function requirePage(min: Role = "redactor") {
  const me = await getMe();
  if (!me) redirect("/admin/entrar?motivo=sesion");
  if (!can(me, min)) redirect("/admin?motivo=permiso");
  return me;
}
/** Para acciones y rutas: lanza un error legible. */
export async function requireAction(min: Role = "redactor") {
  const me = await getMe();
  if (!me) throw new UserError("Tu sesión terminó. Vuelve a entrar al panel.");
  if (!can(me, min)) throw new UserError("Tu rol no permite esta acción.");
  return me;
}
/** Error cuyo mensaje sí puede ver la persona usuaria. */
export class UserError extends Error { constructor(m: string, public status = 400) { super(m); } }
