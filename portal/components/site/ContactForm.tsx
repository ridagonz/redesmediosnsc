"use client";
import { useState } from "react";
import Link from "next/link";

const COPY = {
  contacto: { message: "Mensaje", link: "Enlace de la noticia (opcional)", button: "Enviar mensaje" },
  pauta: { message: "¿Qué quieres promocionar?", link: "Sitio web o red social de la marca (opcional)", button: "Pedir propuesta" },
  noticia: { message: "¿Qué pasó, dónde y cuándo?", link: "Enlace a fotos, video o publicación (opcional)", button: "Enviar noticia" },
};
export function ContactForm({ kind }: { kind: keyof typeof COPY }) {
  const c = COPY[kind];
  const [s, setS] = useState<{ st: "idle" | "sending" | "ok" | "error"; msg?: string }>({ st: "idle" });
  if (s.st === "ok") return <p role="status" className="border-l-8 border-rojo bg-humo p-5 text-lg font-semibold">Recibimos tu mensaje. La redacción te escribirá al correo que dejaste.</p>;
  const field = "mt-1.5 w-full border-2 border-black/60 bg-white px-3 py-2.5 text-base";
  return (
    <form className="grid gap-5 sm:grid-cols-2" onSubmit={async (e) => {
      e.preventDefault(); setS({ st: "sending" });
      const data = Object.fromEntries(new FormData(e.currentTarget));
      try {
        const r = await fetch("/api/contacto", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...data, kind }) });
        const j = await r.json().catch(() => ({}));
        setS(r.ok ? { st: "ok" } : { st: "error", msg: j.error });
      } catch { setS({ st: "error" }); }
    }}>
      <label className="font-semibold">Nombre<input name="name" required minLength={2} maxLength={120} autoComplete="name" className={field} /></label>
      <label className="font-semibold">Correo electrónico<input name="email" type="email" required maxLength={200} autoComplete="email" className={field} /></label>
      <label className="font-semibold">Teléfono o WhatsApp (opcional)<input name="phone" type="tel" maxLength={40} autoComplete="tel" className={field} /></label>
      <label className="font-semibold">{c.link}<input name="link" type="url" maxLength={500} placeholder="https://" className={field} /></label>
      <label className="font-semibold sm:col-span-2">{c.message}<textarea name="message" required minLength={10} maxLength={5000} rows={6} className={field} /></label>
      <label className="absolute -left-[999rem]" aria-hidden="true">No llenar<input name="website" tabIndex={-1} autoComplete="off" /></label>
      <label className="flex items-start gap-3 text-[0.9375rem] leading-snug sm:col-span-2"><input type="checkbox" name="consent" required className="mt-0.5 size-5 shrink-0 accent-rojo" /><span>Autorizo el <Link href="/tratamiento-de-datos-personales" className="underline underline-offset-4">tratamiento de mis datos personales</Link> para recibir respuesta.</span></label>
      <div className="sm:col-span-2">
        <button disabled={s.st === "sending"} className="h-12 bg-black px-7 font-bold text-white hover:bg-rojo hover:text-black disabled:opacity-60">{s.st === "sending" ? "Enviando…" : c.button}</button>
        {s.st === "error" && <p role="alert" className="mt-3 font-semibold text-rojo-texto">{s.msg ?? "El mensaje no se envió. Revisa tu conexión y vuelve a intentarlo."}</p>}
      </div>
    </form>
  );
}
