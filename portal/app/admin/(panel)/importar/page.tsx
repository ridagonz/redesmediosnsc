import { Importer } from "@/components/admin/Importer";
import { PageTitle } from "@/components/admin/PageTitle";
import { aiConfig } from "@/lib/import/ai";
import { requirePage } from "@/lib/server/auth";
export const metadata = { title: "Crear noticia desde un enlace" };
export const maxDuration = 300;
export default async function ImportPage() {
  const me = await requirePage();
  return <><PageTitle title="Crear noticia desde un enlace" text="Pega el enlace de una noticia, un comunicado o una publicación. La IA redacta un borrador original con los hechos de la fuente. No se publica hasta que un editor lo apruebe." />
    {aiConfig().ready ? <Importer /> : <div className="max-w-2xl border-l-8 border-rojo bg-white p-5"><h2 className="text-lg font-extrabold">Falta conectar la IA</h2><p className="mt-2 leading-snug">{me.role === "admin" ? "Agrega la variable AI_API_KEY en Vercel (Settings, Environment Variables) y vuelve a desplegar. La guía está en docs/INSTALACION.md, sección Inteligencia artificial." : "Pide a un administrador que configure la clave de inteligencia artificial."}</p><p className="mt-2">Mientras tanto puedes escribir la noticia manualmente.</p></div>}</>;
}
