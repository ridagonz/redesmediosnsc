import "server-only";
import { UserError } from "./auth";

export type Result<T = unknown> = { ok: true; data: T } | { ok: false; error: string };
type PgError = { code?: string; message: string };

/** Traduce los errores de Postgres a algo que un editor entienda. */
export function pgMessage(e: PgError): string {
  if (e.code === "23505") return /direcci[oó]n/.test(e.message) ? e.message : /slug/.test(e.message) ? "Ya existe otro contenido con esa dirección (URL). Cámbiala y vuelve a guardar." : /external_id/.test(e.message) ? "Ya existe una noticia con ese external_id." : "Ya existe un registro con ese nombre.";
  if (e.code === "42501" || /row-level security/.test(e.message)) return /Tu rol/.test(e.message) ? e.message : "Tu rol no permite esta acción.";
  if (e.code === "23503") return /categor/.test(e.message) ? e.message : "No se puede eliminar porque otro contenido lo usa.";
  if (/published_needs_category/.test(e.message)) return "Elige una categoría antes de publicar.";
  if (e.code === "P0001") return e.message;
  console.error("db:", e.code, e.message);
  return "La base de datos rechazó el cambio. Revisa los campos y vuelve a intentarlo.";
}
export function check<T>(r: { data: T; error: PgError | null }): T {
  if (r.error) throw new UserError(pgMessage(r.error), r.error.code === "23505" ? 409 : r.error.code === "42501" ? 403 : 400);
  return r.data;
}
export async function run<T>(fn: () => Promise<T>): Promise<Result<T>> {
  try { return { ok: true, data: await fn() }; }
  catch (e) {
    if (e instanceof UserError) return { ok: false, error: e.message };
    if (e && typeof e === "object" && "digest" in e) throw e; // redirect() / notFound()
    console.error(e);
    return { ok: false, error: "Algo falló en el servidor. El cambio no se guardó." };
  }
}
