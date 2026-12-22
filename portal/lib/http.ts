import "server-only";
import { createHash } from "node:crypto";
import { dayKey } from "./format";

export const xml = (body: string) =>
  new Response(`<?xml version="1.0" encoding="UTF-8"?>\n${body}`, { headers: { "Content-Type": "application/xml; charset=utf-8" } });

/** Identificador diario irreversible. No se guarda la IP. */
export function visitorHash(req: Request, scope = "") {
  const ip = req.headers.get("x-real-ip") ?? req.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "local";
  const ua = req.headers.get("user-agent") ?? "";
  return createHash("sha256").update([process.env.HASH_SALT ?? "", dayKey(new Date()), ip, scope || ua].join("|")).digest("hex").slice(0, 32);
}
export const isBot = (req: Request) => /bot|crawl|spider|slurp|preview|headless|lighthouse|facebookexternalhit|whatsapp|curl|wget|python|node/i.test(req.headers.get("user-agent") ?? "bot");
export const isUuid = (s: unknown): s is string => typeof s === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);
