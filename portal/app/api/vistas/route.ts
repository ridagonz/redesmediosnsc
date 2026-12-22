import { adminDb } from "@/lib/supabase/admin";
import { isBot, isUuid, visitorHash } from "@/lib/http";

export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { id?: unknown } | null;
  if (!isUuid(body?.id)) return Response.json({ error: "Falta id" }, { status: 400 });
  if (!isBot(req)) {
    const { error } = await adminDb().rpc("register_view", { p_article: body.id, p_visitor: visitorHash(req) });
    if (error) { console.error("vistas:", error.message); return new Response(null, { status: 500 }); }
  }
  return new Response(null, { status: 204 });
}
