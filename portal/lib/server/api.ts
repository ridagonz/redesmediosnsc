import "server-only";
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { adminDb } from "@/lib/supabase/admin";
import { UserError } from "./auth";

export const SCOPES = {
  "articles:read": "Consultar noticias y categorías", "articles:write": "Crear y editar borradores, importar enlaces y subir imágenes",
  "articles:publish": "Publicar, programar y retirar noticias", "categories:write": "Crear, editar y eliminar categorías",
} as const;
export type Scope = keyof typeof SCOPES;
export const hashKey = (k: string) => createHash("sha256").update(k).digest("hex");
export const newKey = () => `nsc_${randomBytes(30).toString("base64url")}`;
export const safeEqual = (a: string, b: string) => { const x = Buffer.from(hashKey(a)), y = Buffer.from(hashKey(b)); return timingSafeEqual(x, y); };

type Ctx = { db: SupabaseClient; has: (s: Scope) => boolean; need: (s: Scope) => void };
/** Envuelve cada endpoint: clave Bearer, alcance y errores JSON uniformes. */
export function api<P = unknown>(scope: Scope | null, fn: (req: Request, ctx: Ctx, params: P) => Promise<unknown>) {
  return async (req: Request, route: { params: Promise<P> }) => {
    try {
      const token = req.headers.get("authorization")?.match(/^Bearer\s+(nsc_[\w-]{20,})$/)?.[1];
      if (!token) return Response.json({ error: "Falta la clave. Envía Authorization: Bearer nsc_..." }, { status: 401 });
      const db = adminDb();
      const { data: key } = await db.from("api_keys").select("id,scopes,active").eq("key_hash", hashKey(token)).maybeSingle();
      if (!key?.active) return Response.json({ error: "Clave no válida o revocada." }, { status: 401 });
      const has = (s: Scope) => (key.scopes as string[]).includes(s);
      const need = (s: Scope) => { if (!has(s)) throw new UserError(`La clave no tiene el permiso ${s}.`, 403); };
      if (scope) need(scope);
      await db.from("api_keys").update({ last_used_at: new Date().toISOString() }).eq("id", key.id);
      const out = await fn(req, { db, has, need }, await route.params);
      return out instanceof Response ? out : Response.json(out);
    } catch (e) {
      if (e instanceof UserError) return Response.json({ error: e.message }, { status: e.status });
      console.error("api:", e);
      return Response.json({ error: "Error interno." }, { status: 500 });
    }
  };
}
export async function json(req: Request): Promise<Record<string, unknown>> {
  const b = await req.json().catch(() => null);
  if (!b || typeof b !== "object" || Array.isArray(b)) throw new UserError("El cuerpo debe ser un objeto JSON.");
  return b as Record<string, unknown>;
}
