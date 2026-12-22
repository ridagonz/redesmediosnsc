import "server-only";
import { randomUUID } from "node:crypto";
import sharp from "sharp";
import type { SupabaseClient } from "@supabase/supabase-js";
import { slugify } from "@/lib/slug";
import type { Media } from "@/lib/types";
import { UserError } from "./auth";
import { check } from "./result";
import { safeFetch } from "./safe-fetch";

export type MediaInfo = { alt: string; credit: string; rights: string; source_url?: string | null; uploaded_by?: string | null; is_demo?: boolean };
const publicUrl = (db: SupabaseClient, path: string) => db.storage.from("media").getPublicUrl(path).data.publicUrl;

/** Original -> WebP de hasta 2000 px + JPG 1200x630 para redes. Quita metadatos (GPS incluido). */
export async function storeImage(db: SupabaseClient, input: Buffer, name: string, info: MediaInfo): Promise<Media> {
  if (!info.alt.trim()) throw new UserError("Describe la imagen en el texto alternativo.");
  let main, og;
  try {
    const img = sharp(input, { limitInputPixels: 80_000_000 }).rotate();
    main = await img.clone().resize({ width: 2000, height: 2000, fit: "inside", withoutEnlargement: true }).webp({ quality: 82 }).toBuffer({ resolveWithObject: true });
    og = await img.clone().resize(1200, 630, { fit: "cover", position: "attention" }).flatten({ background: "#fff" }).jpeg({ quality: 78, mozjpeg: true }).toBuffer();
  } catch { throw new UserError("El archivo no es una imagen válida. Usa JPG, PNG, WebP o AVIF."); }
  const d = new Date(), base = `${d.getUTCFullYear()}/${String(d.getUTCMonth() + 1).padStart(2, "0")}/${slugify(name.replace(/\.\w+$/, "")).slice(0, 60) || "imagen"}-${randomUUID().slice(0, 8)}`;
  const path = `${base}.webp`, og_path = `${base}-og.jpg`;
  const up = { cacheControl: "31536000", upsert: false };
  const [a, b] = await Promise.all([
    db.storage.from("media").upload(path, main.data, { ...up, contentType: "image/webp" }), db.storage.from("media").upload(og_path, og, { ...up, contentType: "image/jpeg" })]);
  if (a.error || b.error) throw new UserError(`No se pudo guardar la imagen: ${(a.error ?? b.error)!.message}`);
  return check(await db.from("media").insert({ ...info, kind: "image", path, og_path, url: publicUrl(db, path), og_url: publicUrl(db, og_path), width: main.info.width, height: main.info.height, bytes: main.data.length, mime: "image/webp" }).select("*").single()) as Media;
}

export async function storeVideo(db: SupabaseClient, path: string, info: MediaInfo, meta: { bytes: number; mime: string; width?: number; height?: number }): Promise<Media> {
  return check(await db.from("media").insert({ ...info, kind: "video", path, url: publicUrl(db, path), bytes: meta.bytes, mime: meta.mime, width: meta.width ?? null, height: meta.height ?? null }).select("*").single()) as Media;
}

export async function importImage(db: SupabaseClient, url: string, info: MediaInfo) {
  const r = await safeFetch(url, { maxBytes: 20_000_000, accept: "image/*", types: /^image\/(jpeg|png|webp|avif|gif)/i, timeout: 25_000 });
  return storeImage(db, r.buffer, new URL(r.url).pathname.split("/").pop() || "imagen", { ...info, source_url: info.source_url ?? url });
}
