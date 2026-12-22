import { z } from "zod";
import { adminDb } from "@/lib/supabase/admin";
import { visitorHash } from "@/lib/http";

const Body = z.object({
  kind: z.enum(["contacto", "pauta", "noticia"]), name: z.string().trim().min(2).max(120), email: z.email().max(200),
  phone: z.string().trim().max(40).optional(), message: z.string().trim().min(10).max(5000),
  link: z.union([z.literal(""), z.url({ protocol: /^https?$/ }).max(500)]).optional(), consent: z.literal("on"), website: z.string().optional(),
});
export async function POST(req: Request) {
  const p = Body.safeParse(await req.json().catch(() => null));
  if (!p.success) return Response.json({ error: "Revisa los campos: faltan datos o el correo no es válido." }, { status: 400 });
  const { website, consent: _c, ...data } = p.data;
  if (website) return Response.json({ ok: true }); // trampa para robots
  const db = adminDb(), ip_hash = visitorHash(req, "form");
  const { count, error: e1 } = await db.from("submissions").select("id", { count: "exact", head: true }).eq("ip_hash", ip_hash).gt("created_at", new Date(Date.now() - 3600_000).toISOString());
  if ((count ?? 0) >= 5) return Response.json({ error: "Enviaste varios mensajes seguidos. Vuelve a intentarlo en una hora." }, { status: 429 });
  const { error } = await db.from("submissions").insert({ ...data, phone: data.phone || null, link: data.link || null, ip_hash });
  if (e1 || error) { console.error("contacto:", e1?.message ?? error?.message); return Response.json({ error: "No pudimos guardar tu mensaje. Inténtalo de nuevo." }, { status: 500 }); }
  return Response.json({ ok: true });
}
