import { MessageActions } from "@/components/admin/MessageActions";
import { PageTitle } from "@/components/admin/PageTitle";
import { fmtDateTime } from "@/lib/format";
import { requirePage } from "@/lib/server/auth";
import { check } from "@/lib/server/result";
import { userDb } from "@/lib/supabase/server";
export const metadata = { title: "Mensajes" };
const KIND = { contacto: "Contacto", pauta: "Pauta con nosotros", noticia: "Envíanos una noticia" };
type Row = { id: string; kind: keyof typeof KIND; name: string; email: string; phone: string | null; message: string; link: string | null; status: "nuevo" | "atendido"; created_at: string };
export default async function Messages() {
  await requirePage("editor");
  const rows = (check(await (await userDb()).from("submissions").select("id,kind,name,email,phone,message,link,status,created_at").order("status", { ascending: false }).order("created_at", { ascending: false }).limit(200)) ?? []) as Row[];
  return <><PageTitle title="Mensajes" text="Lo que envían los lectores desde los formularios del sitio. Contrasta cualquier dato antes de publicarlo." />
    {rows.length ? <ul className="flex max-w-4xl flex-col gap-3">{rows.map((m) => <li key={m.id} className={`border border-linea bg-white p-4 ${m.status === "nuevo" ? "border-l-8 border-l-rojo" : ""}`}><p className="font-bold">{KIND[m.kind]}: {m.name}</p><p className="text-sm text-gris">{fmtDateTime(m.created_at)}</p><p className="mt-3 whitespace-pre-wrap break-words leading-snug">{m.message}</p>
      {m.link && <p className="mt-2 break-all text-sm">Enlace enviado: {m.link}</p>}<div className="mt-3 flex flex-wrap items-center justify-between gap-3"><p className="text-[0.9375rem]"><a className="text-rojo-texto underline" href={`mailto:${m.email}`}>{m.email}</a>{m.phone && <span className="ml-4">{m.phone}</span>}</p><MessageActions id={m.id} status={m.status} /></div></li>)}</ul> : <p className="border border-linea bg-white p-8">No hay mensajes.</p>}</>;
}
