import { adminDb } from "@/lib/supabase/admin";
import { safeEqual } from "@/lib/server/api";
import { refreshSite } from "@/lib/server/refresh";
import { dispatchWebhooks } from "@/lib/server/webhooks";
export const maxDuration = 60;
/** Publica lo programado y entrega webhooks. La llama Supabase (pg_cron) cada minuto si hay algo pendiente; n8n también puede hacerlo. */
async function handler(req: Request) {
  const secret = process.env.CRON_SECRET ?? "";
  if (secret.length < 16 || !safeEqual(req.headers.get("authorization") ?? "", `Bearer ${secret}`)) return Response.json({ error: "No autorizado" }, { status: 401 });
  const { data: published, error } = await adminDb().rpc("publish_due_articles");
  if (error) { console.error("tareas:", error.message); return Response.json({ error: "Falló la publicación programada" }, { status: 500 }); }
  refreshSite();
  return Response.json({ published, webhooks: await dispatchWebhooks() });
}
export { handler as GET, handler as POST };
