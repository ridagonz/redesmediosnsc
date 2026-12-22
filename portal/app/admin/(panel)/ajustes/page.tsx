import { PageTitle } from "@/components/admin/PageTitle";
import { SettingsForms } from "@/components/admin/SettingsForms";
import { Panel } from "@/components/admin/ui";
import { SITE_URL } from "@/lib/env";
import { aiConfig } from "@/lib/import/ai";
import { getSettings } from "@/lib/queries";
import { requirePage } from "@/lib/server/auth";
export const metadata = { title: "Ajustes" };
export default async function SettingsPage() {
  await requirePage("admin");
  const s = await getSettings(), ai = aiConfig(), t = s.tracking;
  const st: [string, boolean, string, string][] = [
    ["Dominio del sitio", !/localhost|127\.0\.0\.1|vercel\.app/.test(SITE_URL), SITE_URL, `Usa ${SITE_URL}. Define NEXT_PUBLIC_SITE_URL con tu dominio.`],
    ["Redacción con IA", ai.ready, `Modelo ${ai.model}`, "Falta AI_API_KEY en Vercel."], ["Tareas programadas", Boolean(process.env.CRON_SECRET), "Clave definida en el servidor", "Falta CRON_SECRET en Vercel."],
    ["Lectura de enlaces de Instagram y Facebook", Boolean(process.env.META_OEMBED_TOKEN), "Token de Meta definido", "Opcional. Sin META_OEMBED_TOKEN, pega el texto de la publicación al importar."],
    ["Google Analytics o Tag Manager", Boolean(t.ga4 || t.gtm), "Conectado", "Agrega el ID en Medición."], ["Search Console", Boolean(t.search_console), "Código agregado", "Agrega el código en Medición."], ["AdSense", Boolean(t.adsense_client), "ID agregado", "Opcional, solo para vender pauta con Google."]];
  return <><PageTitle title="Ajustes" /><div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_24rem]"><SettingsForms site={s.site} social={s.social} tracking={s.tracking} />
    <Panel title="Estado de los servicios" className="self-start"><ul className="flex flex-col gap-3">{st.map(([n, ok, yes, no]) => <li key={n} className={`border-l-8 pl-3 leading-snug ${ok ? "border-verde" : "border-ambar"}`}><strong>{n}: {ok ? "listo" : "pendiente"}</strong><span className="block break-words text-sm text-gris">{ok ? yes : no}</span></li>)}</ul></Panel></div></>;
}
