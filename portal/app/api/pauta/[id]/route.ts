import { adminDb } from "@/lib/supabase/admin";
import { isBot, isUuid } from "@/lib/http";
import { SITE_URL } from "@/lib/env";

/** Cuenta el clic y lleva al anunciante. El destino sale siempre de la base, nunca de la URL. */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) return Response.redirect(SITE_URL, 302);
  const db = adminDb();
  const { data } = isBot(req) ? await db.from("ads").select("link_url").eq("id", id).maybeSingle().then((r) => ({ data: r.data?.link_url })) : await db.rpc("click_ad", { p_ad: id });
  return new Response(null, { status: 302, headers: { Location: typeof data === "string" && data ? data : SITE_URL, "Cache-Control": "no-store" } });
}
