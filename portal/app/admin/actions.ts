"use server";
import { randomBytes } from "node:crypto";
import { after } from "next/server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { adminDb } from "@/lib/supabase/admin";
import { userDb } from "@/lib/supabase/server";
import { cleanBody } from "@/lib/html";
import { importNews, type ImportInput } from "@/lib/import/pipeline";
import { searchFreeImages, type FreeImage } from "@/lib/import/images";
import { hashKey, newKey, SCOPES } from "@/lib/server/api";
import { createArticle, parseInput, transition, updateArticle, type Transition } from "@/lib/server/articles";
import { can, requireAction, UserError } from "@/lib/server/auth";
import { saveCategory as saveCat } from "@/lib/server/categories";
import { importImage, storeImage, storeVideo } from "@/lib/server/media";
import { refreshSite } from "@/lib/server/refresh";
import { check, run } from "@/lib/server/result";
import { checkUrl } from "@/lib/server/safe-fetch";
import { dispatchWebhooks, EVENTS } from "@/lib/server/webhooks";
import { slugify } from "@/lib/slug";
import { RIGHTS_LABEL, type Media, type Role } from "@/lib/types";

const webhooks = () => after(() => dispatchWebhooks().catch((e) => console.error("webhooks:", e)));
const id = (v: unknown) => { const p = z.uuid().safeParse(v); if (!p.success) throw new UserError("Identificador no válido."); return p.data; };
const parse = <T extends z.ZodType>(s: T, v: unknown): z.infer<T> => { const p = s.safeParse(v); if (!p.success) throw new UserError(p.error.issues[0].message); return p.data; };

// ---------- Sesión ----------
export const signIn = async (email: string, password: string) => run(async () => {
  const db = await userDb();
  const { data, error } = await db.auth.signInWithPassword({ email: String(email).trim(), password: String(password) });
  if (error) throw new UserError(error.status === 429 ? "Demasiados intentos. Espera un minuto y vuelve a probar." : error.code === "invalid_credentials" ? "El correo o la contraseña no coinciden." : "No fue posible entrar. Vuelve a intentarlo.");
  const { data: p } = await db.from("profiles").select("active").eq("id", data.user.id).maybeSingle();
  if (!p?.active) { await db.auth.signOut(); throw new UserError("Tu cuenta no tiene acceso al panel. Habla con un administrador."); }
});
export async function signOut() { await (await userDb()).auth.signOut(); redirect("/admin/entrar"); }
export const changePassword = async (current: string, next: string) => run(async () => {
  const me = await requireAction();
  if (String(next).length < 10) throw new UserError("La contraseña nueva debe tener al menos 10 caracteres.");
  const db = await userDb();
  if ((await db.auth.signInWithPassword({ email: me.email, password: String(current) })).error) throw new UserError("La contraseña actual no es correcta.");
  const { error } = await db.auth.updateUser({ password: String(next) });
  if (error) throw new UserError(error.code === "same_password" ? "La contraseña nueva debe ser distinta de la actual." : "La contraseña no cumple los requisitos de seguridad.");
});

// ---------- Noticias ----------
const TO = ["draft", "review", "publish", "archive", "trash", "restore"] as const;
export const saveArticle = async (articleId: string | null, raw: unknown, o: { to?: Transition; at?: string | null; expect?: string } = {}) => run(async () => {
  const me = await requireAction();
  if (o.to) parse(z.enum(TO), o.to);
  if (o.to && !["draft", "review"].includes(o.to) && !can(me, "editor")) throw new UserError("Tu rol no permite publicar. Envía la noticia a revisión.");
  const db = await userDb(), input = parseInput(raw);
  const at = o.at ? parse(z.iso.datetime({ offset: true, message: "La fecha de publicación no es válida." }), o.at) : undefined;
  let saved = articleId ? await updateArticle(db, id(articleId), input, o.expect) : await createArticle(db, input, "draft", { author_id: me.id });
  // La noticia ya quedó guardada: si el cambio de estado falla, se informa sin perder el texto ni duplicarla
  let problem: string | null = null;
  if (o.to) { try { saved = await transition(db, saved.id, o.to, at); } catch (e) { if (!(e instanceof UserError)) throw e; problem = e.message; } }
  refreshSite(); webhooks();
  return { ...saved, problem };
});
export const changeStatus = async (articleId: string, to: Transition) => run(async () => {
  parse(z.enum(TO), to);
  const me = await requireAction();
  if (["publish", "archive", "restore"].includes(to) && !can(me, "editor")) throw new UserError("Tu rol no permite esta acción.");
  const saved = await transition(await userDb(), id(articleId), to);
  refreshSite(); webhooks();
  return saved;
});
export const destroyArticle = async (articleId: string) => run(async () => {
  await requireAction("admin");
  const rows = check(await (await userDb()).from("articles").delete().eq("id", id(articleId)).not("deleted_at", "is", null).select("id"));
  if (!rows?.length) throw new UserError("Solo se eliminan definitivamente las noticias que están en la papelera.");
  refreshSite();
});
export const restoreRevision = async (articleId: string, revisionId: number) => run(async () => {
  await requireAction("editor");
  const db = await userDb();
  const rev = check(await db.from("article_revisions").select("snapshot").eq("article_id", id(articleId)).eq("id", Number(revisionId)).maybeSingle());
  if (!rev) throw new UserError("Esa versión no existe.");
  const s = rev.snapshot as Record<string, unknown>;
  const keep = ["title", "subtitle", "body_html", "category_id", "byline", "cover_media_id", "cover_alt", "cover_credit", "gallery", "video_url", "video_vertical", "sources", "corrections", "department", "city", "seo_title", "seo_description"];
  await updateArticle(db, articleId, parseInput(Object.fromEntries(keep.map((k) => [k, s[k]]))));
  refreshSite(); webhooks();
});
export const removeDemo = async () => run(async () => {
  await requireAction("admin");
  const db = adminDb();
  const { data: files } = await db.from("media").select("path,og_path").eq("is_demo", true);
  const gone = check(await db.from("articles").delete().eq("is_demo", true).select("id"));
  check(await db.from("media").delete().eq("is_demo", true));
  const paths = (files ?? []).flatMap((f) => [f.path, f.og_path]).filter(Boolean) as string[];
  if (paths.length) await db.storage.from("media").remove(paths);
  refreshSite();
  return gone?.length ?? 0;
});
export const importArticle = async (input: ImportInput) => run(async () => {
  const me = await requireAction();
  const r = await importNews(await userDb(), { url: String(input.url ?? ""), text: String(input.text ?? ""), source_name: String(input.source_name ?? "").slice(0, 200), note: String(input.note ?? ""), force: input.force === true }, { userId: me.id, origin: "ia" });
  revalidatePath("/admin", "layout");
  return r;
});

// ---------- Portada ----------
export const findArticles = async (q: string) => run(async () => {
  await requireAction("editor");
  const term = String(q).replace(/[%,()\\*]/g, " ").trim();
  let s = (await userDb()).from("articles").select("id,title,status,published_at,cover_url,is_demo,category:categories(name)").is("deleted_at", null).in("status", ["published", "scheduled"]);
  if (term) s = s.ilike("title", `%${term}%`);
  return check(await s.order("published_at", { ascending: false }).limit(12)) as unknown as { id: string; title: string; status: string; published_at: string; cover_url: string | null; is_demo: boolean; category: { name: string } | null }[];
});
export const saveCarousel = async (ids: string[]) => run(async () => {
  await requireAction("editor");
  check(await (await userDb()).rpc("set_carousel", { ids: parse(z.array(z.uuid()).max(5), ids) }));
  refreshSite();
});
export const setBreaking = async (articleId: string, on: boolean, until: string | null) => run(async () => {
  await requireAction("editor");
  await updateArticle(await userDb(), id(articleId), parseInput({ is_breaking: Boolean(on), breaking_until: on ? until : null }));
  refreshSite();
});
const Block = z.object({ title: z.string().trim().min(2, "Escribe el título del bloque.").max(60), layout: z.enum(["lead_four", "grid", "columns", "feature", "media"]), enabled: z.boolean() });
export const saveBlock = async (blockId: string, raw: unknown) => run(async () => {
  await requireAction("admin");
  check(await (await userDb()).from("home_blocks").update(parse(Block.partial(), raw)).eq("id", id(blockId))); refreshSite();
});
export const addBlock = async (categoryId: string) => run(async () => {
  await requireAction("admin");
  const db = await userDb();
  const c = check(await db.from("categories").select("name").eq("id", id(categoryId)).single());
  check(await db.from("home_blocks").insert({ type: "category", title: c!.name, category_id: categoryId, layout: "grid", position: 999 })); refreshSite();
});
export const deleteBlock = async (blockId: string) => run(async () => {
  await requireAction("admin");
  check(await (await userDb()).from("home_blocks").delete().eq("id", id(blockId)).eq("type", "category")); refreshSite();
});
export const reorder = async (kind: "categories" | "home_blocks", ids: string[]) => run(async () => {
  await requireAction(kind === "categories" ? "editor" : "admin");
  check(await (await userDb()).rpc("reorder", { kind, ids: parse(z.array(z.uuid()).max(200), ids) })); refreshSite();
});

// ---------- Categorías y etiquetas ----------
export const saveCategory = async (categoryId: string | null, raw: unknown) => run(async () => {
  await requireAction("editor"); await saveCat(await userDb(), raw, categoryId ? id(categoryId) : undefined); refreshSite();
});
export const deleteCategory = async (categoryId: string, to: string | null) => run(async () => {
  await requireAction("editor");
  const n = check(await (await userDb()).rpc("delete_category", { target: id(categoryId), reassign_to: to ? id(to) : null })); refreshSite();
  return n as number;
});
export const saveTag = async (tagId: string, name: string) => run(async () => {
  await requireAction("editor");
  const n = parse(z.string().trim().min(2, "La etiqueta es muy corta.").max(60), name);
  check(await (await userDb()).from("tags").update({ name: n, slug: slugify(n) }).eq("id", id(tagId))); refreshSite();
});
export const deleteTag = async (tagId: string) => run(async () => { await requireAction("editor"); check(await (await userDb()).from("tags").delete().eq("id", id(tagId))); refreshSite(); });

// ---------- Multimedia ----------
const MediaInfo = z.object({
  alt: z.string().trim().min(3, "Describe la imagen o el video (mínimo 3 caracteres).").max(300), credit: z.string().trim().min(2, "Escribe el crédito: quién hizo la foto o el video.").max(200),
  rights: z.enum(Object.keys(RIGHTS_LABEL) as [string, ...string[]], { message: "Elige el tipo de derechos." }), source_url: z.string().max(2000).nullish(),
});
/** El navegador sube el archivo directo a Supabase (sin el límite de 4,5 MB de Vercel) y aquí se procesa. */
export const finishUpload = async (path: string, name: string, raw: unknown, meta: { width?: number; height?: number }) => run(async () => {
  const me = await requireAction();
  if (!new RegExp(`^entrada/${me.id}/[\\w-]+\\.\\w{2,5}$`).test(path)) throw new UserError("Ruta de archivo no válida.");
  const db = await userDb(), info = { ...parse(MediaInfo, raw), uploaded_by: me.id };
  const { data: file, error } = await db.storage.from("media").download(path);
  if (error) throw new UserError("El archivo no terminó de subir. Vuelve a intentarlo.");
  if (file.type.startsWith("video/")) {
    const dim = (n: unknown) => (typeof n === "number" && n > 0 && n < 20000 ? Math.round(n) : undefined);
    return storeVideo(db, path, info, { bytes: file.size, mime: file.type, width: dim(meta.width), height: dim(meta.height) });
  }
  try { return await storeImage(db, Buffer.from(await file.arrayBuffer()), String(name), info); }
  finally { await db.storage.from("media").remove([path]); }
});
export const listMedia = async (kind: "image" | "video", q: string) => run(async () => {
  await requireAction();
  let s = (await userDb()).from("media").select("*").eq("kind", kind);
  if (String(q).trim()) s = s.textSearch("search", String(q), { type: "websearch", config: "public.es" });
  return check(await s.order("created_at", { ascending: false }).limit(36)) as Media[];
});
export const updateMedia = async (mediaId: string, raw: unknown) => run(async () => {
  await requireAction(); check(await (await userDb()).from("media").update(parse(MediaInfo, raw)).eq("id", id(mediaId)));
});
export const deleteMedia = async (mediaId: string) => run(async () => {
  await requireAction("editor");
  const db = await userDb();
  const m = check(await db.from("media").select("path,og_path,url").eq("id", id(mediaId)).maybeSingle());
  if (!m) throw new UserError("El archivo no existe.");
  // `url` sale de la base; aun así se escapan los comodines de LIKE
  const like = `%${m.url.replace(/[%_\\]/g, "\\$&")}%`;
  const uses = await Promise.all([
    db.from("articles").select("id", { count: "exact", head: true }).eq("cover_media_id", mediaId), db.from("articles").select("id", { count: "exact", head: true }).eq("video_url", m.url),
    db.from("articles").select("id", { count: "exact", head: true }).like("body_html", like), db.from("articles").select("id", { count: "exact", head: true }).contains("gallery", JSON.stringify([{ url: m.url }])),
    db.from("ads").select("id", { count: "exact", head: true }).or(`image_url.eq."${m.url}",mobile_image_url.eq."${m.url}"`)]);
  if (uses.some((u) => u.error)) throw new UserError("No pudimos comprobar si el archivo está en uso. Vuelve a intentarlo.");
  const n = uses.reduce((t, u) => t + (u.count ?? 0), 0);
  if (n) throw new UserError(`No se puede eliminar: está en uso en ${n} ${n === 1 ? "lugar" : "lugares"} (noticias, papelera o pauta).`);
  check(await db.from("media").delete().eq("id", mediaId));
  await db.storage.from("media").remove([m.path, m.og_path].filter(Boolean) as string[]);
});
export const findFreeImages = async (q: string) => run(async () => { await requireAction(); return searchFreeImages(parse(z.string().trim().min(2, "Escribe qué buscas."), q)); });
export const takeFreeImage = async (img: FreeImage, alt: string) => run(async () => {
  const me = await requireAction();
  return importImage(await userDb(), String(img.url), { alt: parse(MediaInfo.shape.alt, alt), credit: String(img.credit).slice(0, 200), rights: /público|CC0/.test(img.license) ? "dominio_publico" : "creative_commons", source_url: String(img.page).slice(0, 2000), uploaded_by: me.id });
});

// ---------- Pauta, páginas, mensajes ----------
const opt = z.string().trim().max(2000).transform((v) => v || null).nullable();
const Ad = z.object({
  name: z.string().trim().min(2, "Escribe el nombre del anunciante o campaña.").max(120), placement: z.enum(["top", "below_carousel", "sidebar", "between_blocks", "in_article"]), kind: z.enum(["image", "adsense"]),
  image_url: opt, image_width: z.number().int().positive().nullable(), image_height: z.number().int().positive().nullable(), mobile_image_url: opt, link_url: opt, adsense_slot: opt,
  starts_at: z.iso.datetime({ message: "Elige la fecha de inicio." }), ends_at: z.iso.datetime().nullable(), active: z.boolean(),
}).refine((a) => a.kind !== "image" || a.image_url, "Sube la pieza del banner.").refine((a) => a.kind !== "image" || (a.link_url && /^https?:\/\//.test(a.link_url)), "Escribe el enlace de destino, con https://")
  .refine((a) => a.kind !== "adsense" || /^\d{6,20}$/.test(a.adsense_slot ?? ""), "El bloque de AdSense es un número. Lo encuentras en Anuncios > Por bloque de anuncios.").refine((a) => !a.ends_at || a.ends_at > a.starts_at, "La fecha final debe ser posterior a la inicial.");
export const saveAd = async (adId: string | null, raw: unknown) => run(async () => {
  await requireAction("admin");
  const db = await userDb(), row = parse(Ad, raw);
  check(await (adId ? db.from("ads").update(row).eq("id", id(adId)) : db.from("ads").insert(row))); refreshSite();
});
export const deleteAd = async (adId: string) => run(async () => { await requireAction("admin"); check(await (await userDb()).from("ads").delete().eq("id", id(adId))); refreshSite(); });
export const savePage = async (slug: string, raw: unknown) => run(async () => {
  await requireAction("admin");
  const p = parse(z.object({ title: z.string().trim().min(2, "Escribe el título.").max(120), meta_description: z.string().trim().max(320), body_html: z.string().max(200_000) }), raw);
  check(await (await userDb()).from("pages").update({ ...p, body_html: cleanBody(p.body_html), updated_at: new Date().toISOString() }).eq("slug", slug)); refreshSite();
});
export const setSubmission = async (sid: string, status: "nuevo" | "atendido" | "borrar") => run(async () => {
  await requireAction("editor");
  const t = (await userDb()).from("submissions");
  check(status === "borrar" ? await t.delete().eq("id", id(sid)) : await t.update({ status: parse(z.enum(["nuevo", "atendido"]), status) }).eq("id", id(sid)));
  revalidatePath("/admin", "layout");
});

// ---------- Usuarios ----------
const RoleS = z.enum(["admin", "editor", "redactor"]);
const tempPassword = () => randomBytes(12).toString("base64url");
export const createUser = async (raw: { email: string; full_name: string; role: Role }) => run(async () => {
  await requireAction("admin");
  const u = parse(z.object({ email: z.email("El correo no es válido."), full_name: z.string().trim().min(2, "Escribe el nombre.").max(120), role: RoleS }), raw);
  const db = adminDb(), password = tempPassword();
  const { data, error } = await db.auth.admin.createUser({ email: u.email, password, email_confirm: true });
  if (error) throw new UserError(error.code === "email_exists" ? "Ya existe una cuenta con ese correo." : "No fue posible crear la cuenta.");
  const r = await db.from("profiles").insert({ id: data.user.id, full_name: u.full_name, role: u.role });
  if (r.error) { await db.auth.admin.deleteUser(data.user.id); check(r); }
  revalidatePath("/admin/usuarios");
  return { password };
});
export const updateUser = async (uid: string, raw: unknown) => run(async () => {
  const me = await requireAction("admin");
  const p = parse(z.object({ full_name: z.string().trim().min(2, "Escribe el nombre.").max(120), role: RoleS, active: z.boolean(), position: z.string().trim().max(120).nullable(), bio: z.string().trim().max(600).nullable(), show_public: z.boolean() }).partial(), raw);
  if (uid === me.id && ((p.role && p.role !== "admin") || p.active === false)) throw new UserError("No puedes quitarte a ti mismo el acceso de administrador.");
  check(await (await userDb()).from("profiles").update(p).eq("id", id(uid)));
  if (p.active === false) await adminDb().auth.admin.updateUserById(uid, { ban_duration: "876000h" });
  if (p.active === true) await adminDb().auth.admin.updateUserById(uid, { ban_duration: "none" });
  refreshSite();
});
export const resetPassword = async (uid: string) => run(async () => {
  await requireAction("admin");
  const password = tempPassword();
  const { error } = await adminDb().auth.admin.updateUserById(id(uid), { password });
  if (error) throw new UserError("No fue posible cambiar la contraseña.");
  return { password };
});

// ---------- Integraciones y ajustes ----------
export const createApiKey = async (name: string, scopes: string[]) => run(async () => {
  const me = await requireAction("admin");
  const key = newKey();
  const row = { name: parse(z.string().trim().min(2, "Ponle un nombre a la clave.").max(80), name), scopes: parse(z.array(z.enum(Object.keys(SCOPES) as [string, ...string[]])).min(1, "Elige al menos un permiso."), scopes), key_hash: hashKey(key), prefix: key.slice(0, 10), created_by: me.id };
  check(await (await userDb()).from("api_keys").insert(row));
  revalidatePath("/admin/integraciones");
  return { key };
});
export const revokeApiKey = async (kid: string) => run(async () => { await requireAction("admin"); check(await (await userDb()).from("api_keys").delete().eq("id", id(kid))); revalidatePath("/admin/integraciones"); });
export const createWebhook = async (name: string, url: string, events: string[]) => run(async () => {
  await requireAction("admin"); checkUrl(url);
  const secret = randomBytes(24).toString("hex");
  check(await (await userDb()).from("webhooks").insert({ name: parse(z.string().trim().min(2, "Ponle un nombre al webhook.").max(80), name), url, secret, events: parse(z.array(z.enum(Object.keys(EVENTS) as [string, ...string[]])).min(1, "Elige al menos un evento."), events) }));
  revalidatePath("/admin/integraciones");
  return { secret };
});
export const deleteWebhook = async (wid: string) => run(async () => { await requireAction("admin"); check(await (await userDb()).from("webhooks").delete().eq("id", id(wid))); revalidatePath("/admin/integraciones"); });
export const retryDelivery = async (did: string) => run(async () => {
  await requireAction("admin");
  check(await (await userDb()).from("webhook_deliveries").update({ status: "pending", attempts: 0, next_attempt_at: new Date().toISOString() }).eq("id", id(did)));
  await dispatchWebhooks(); revalidatePath("/admin/integraciones");
});
const link = z.string().trim().max(300).refine((v) => !v || /^https:\/\//.test(v), "Los enlaces deben empezar por https://");
const code = (re: RegExp, m: string) => z.string().trim().refine((v) => !v || re.test(v), m);
const Settings = {
  site: z.object({ name: z.string().trim().min(2, "Escribe el nombre del medio.").max(80), description: z.string().trim().max(300), contact_email: z.union([z.literal(""), z.email("El correo de contacto no es válido.")]), address: z.string().trim().max(200), ticker_enabled: z.boolean() }),
  social: z.object({ facebook: link, instagram: link, tiktok: link, whatsapp: link, x: link, youtube: link }),
  tracking: z.object({ ga4: code(/^G-[A-Z0-9]{4,15}$/, "El ID de Analytics tiene la forma G-XXXXXXXXXX."), gtm: code(/^GTM-[A-Z0-9]{4,12}$/, "El ID de Tag Manager tiene la forma GTM-XXXXXXX."), search_console: code(/^[\w-]{20,100}$/, "Pega solo el código de verificación, sin la etiqueta HTML."), adsense_client: code(/^ca-pub-\d{10,20}$/, "El ID de AdSense tiene la forma ca-pub-0000000000000000.") }),
};
export const saveSettings = async (key: keyof typeof Settings, raw: unknown) => run(async () => {
  await requireAction("admin");
  if (!Object.hasOwn(Settings, key)) throw new UserError("Ajuste desconocido.");
  check(await (await userDb()).from("settings").update({ value: parse(Settings[key], raw), updated_at: new Date().toISOString() }).eq("key", key)); refreshSite();
});
