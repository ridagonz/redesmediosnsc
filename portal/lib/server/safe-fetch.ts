import "server-only";
import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import ipaddr from "ipaddr.js";
import { Agent, fetch as undiciFetch, EnvHttpProxyAgent } from "undici";
import { UserError } from "./auth";

/** Solo direcciones públicas: bloquea redes privadas, metadatos de la nube, loopback y equivalentes IPv6. */
export function isPublicIp(ip: string) {
  try { return ipaddr.process(ip).range() === "unicast"; } catch { return false; }
}
export function checkUrl(raw: string): URL {
  let u: URL;
  try { u = new URL(raw.trim()); } catch { throw new UserError("El enlace no es válido. Copia la dirección completa, con https://"); }
  if (!/^https?:$/.test(u.protocol)) throw new UserError("Solo se aceptan enlaces http o https.");
  if (u.username || u.password) throw new UserError("El enlace no puede incluir usuario ni contraseña.");
  if (u.port && !["80", "443"].includes(u.port) && !allowPrivate()) throw new UserError("El enlace usa un puerto no permitido.");
  if (isIP(u.hostname.replace(/^\[|\]$/g, "")) && !isPublicIp(u.hostname.replace(/^\[|\]$/g, "")) && !allowPrivate()) throw new UserError("El enlace apunta a una red privada.");
  return u;
}
/** Exclusivo de pruebas locales; ignorado en producción de Vercel. */
const allowPrivate = () => process.env.ALLOW_PRIVATE_FETCH === "1" && !process.env.VERCEL;

/** El conector valida la IP real a la que se conecta: evita que el DNS cambie entre validar y descargar. */
const guarded = new Agent({
  connect: {
    lookup: (host, options, cb) => {
      lookup(host, { all: true }).then((list) => {
        const ok = list.filter((a) => allowPrivate() || isPublicIp(a.address));
        if (!ok.length) return cb(new Error("PRIVATE_ADDRESS"), "", 4);
        if (options.all) return (cb as unknown as (e: null, l: typeof ok) => void)(null, ok);
        cb(null, ok[0].address, ok[0].family);
      }, (e) => cb(e, "", 4));
    },
  },
});
const dispatcher = () => (process.env.FETCH_VIA_PROXY === "1" && !process.env.VERCEL ? new EnvHttpProxyAgent() : guarded);
export const USER_AGENT = "NoticiasSinCuentosBot/1.0 (importador editorial)";

export async function safeFetch(raw: string, o: { maxBytes: number; accept: string; types: RegExp; timeout?: number; method?: string; body?: string; headers?: Record<string, string> }) {
  let url = checkUrl(raw);
  const signal = AbortSignal.timeout(o.timeout ?? 15_000);
  for (let hop = 0; hop < 5; hop++) {
    let res;
    try {
      res = await undiciFetch(url, { method: o.method, body: o.body, redirect: "manual", signal, dispatcher: dispatcher(), headers: { "User-Agent": USER_AGENT, Accept: o.accept, "Accept-Language": "es-CO,es;q=0.9", ...o.headers } });
    } catch (e) {
      const cause = String((e as { cause?: { message?: string } }).cause?.message ?? e);
      if (/PRIVATE_ADDRESS/.test(cause)) throw new UserError("El enlace apunta a una red privada.");
      throw new UserError(/timeout|abort/i.test(String(e)) ? "El sitio tardó demasiado en responder." : "No fue posible conectarse con ese sitio.", 502);
    }
    if (res.status >= 300 && res.status < 400 && res.headers.get("location")) {
      await res.body?.cancel();
      url = checkUrl(new URL(res.headers.get("location")!, url).toString());
      continue;
    }
    if (!res.ok) { await res.body?.cancel(); throw new UserError(`El sitio respondió con el error ${res.status}.`, res.status === 404 ? 404 : 502); }
    const type = res.headers.get("content-type") ?? "";
    if (!o.types.test(type)) { await res.body?.cancel(); throw new UserError("El enlace no contiene el tipo de archivo esperado."); }
    const chunks: Uint8Array[] = []; let size = 0;
    for await (const c of res.body ?? []) { size += c.length; if (size > o.maxBytes) throw new UserError("El contenido es demasiado grande."); chunks.push(c); }
    return { url: url.toString(), type, buffer: Buffer.concat(chunks) };
  }
  throw new UserError("El enlace redirige demasiadas veces.");
}
