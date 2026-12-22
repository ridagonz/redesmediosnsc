import Image from "next/image";
import Link from "next/link";
import type { Article, Card, Social } from "@/lib/types";
import { absolute } from "@/lib/env";
import { bodyParts } from "@/lib/html";
import { fmtDate, fmtDateTime, readingMinutes } from "@/lib/format";
import { deptSlug } from "@/lib/departments";
import { BrandIcon } from "@/components/BrandIcon";
import { AdSlot } from "./Ads";
import { socialLinks } from "./Blocks";
import { SectionTitle, StackCard, TextItem } from "./Cards";
import { Embed } from "./Embed";
import { ShareBar } from "./Share";

export async function ArticleView({ a, related, social, most = [] }: { a: Article; related: Card[]; social: Social; most?: Card[] }) {
  const url = absolute(`/noticia/${a.slug}`);
  const side = await AdSlot({ placement: "sidebar" });
  const links = socialLinks(social);
  const place = [a.city, a.department].filter(Boolean).join(", ");
  return (
    <div className="contenedor pb-12 pt-6 lg:pt-8">
      <article data-testid="noticia">
        <header className="mx-auto max-w-[56rem] lg:mx-0">
          <nav aria-label="Ruta" className="text-sm text-gris"><ol className="flex flex-wrap gap-x-2">
            <li><Link href="/" className="underline-offset-4 hover:underline">Inicio</Link></li>
            {a.category && <li className="flex gap-x-2"><span aria-hidden>/</span><Link href={`/${a.category.slug}`} className="underline-offset-4 hover:underline">{a.category.name}</Link></li>}
          </ol></nav>
          <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2">
            {a.category && <Link href={`/${a.category.slug}`} className="sesgo ml-1 font-bold text-white">{a.category.name}</Link>}
            {place && (a.department ? <Link href={`/regiones/${deptSlug(a.department)}`} className="text-[0.9375rem] font-semibold underline-offset-4 hover:underline">{place}</Link> : <span className="font-semibold">{place}</span>)}
          </div>
          {a.is_sponsored && <p className="mt-4 border-l-8 border-ambar bg-humo px-4 py-3 font-semibold">Contenido patrocinado{a.sponsor_name && ` por ${a.sponsor_name}`}. No fue elaborado por la redacción.</p>}
          {a.is_demo && <p className="mt-4 border-l-8 border-gris bg-humo px-4 py-3 font-semibold" data-testid="aviso-demo">Contenido de demostración. Este texto muestra cómo funciona el portal y no describe hechos reales.</p>}
          <h1 className="titular mt-4 text-[2.1rem] text-black sm:text-[2.8rem] lg:text-[3.4rem]">{a.title}</h1>
          {a.subtitle && <p className="mt-4 max-w-[62ch] font-serif text-[1.25rem] leading-snug text-gris lg:text-[1.4rem]">{a.subtitle}</p>}
          <div className="mt-5 flex flex-col gap-1 text-[0.9375rem]">
            <p className="font-bold">{a.byline}</p>
            <p className="text-gris">Publicada el <time dateTime={a.published_at}>{fmtDateTime(a.published_at)}</time></p>
            {a.content_updated_at && <p className="text-gris">Actualizada el <time dateTime={a.content_updated_at}>{fmtDateTime(a.content_updated_at)}</time></p>}
            <p className="text-gris">{readingMinutes(a.body_html)} min de lectura</p>
          </div>
          <div className="mt-5"><ShareBar url={url} title={a.title} /></div>
        </header>

        <div className="mt-7 grid gap-12 lg:grid-cols-[minmax(0,1fr)_300px]">
          <div className="min-w-0">
            {a.video_url ? (
              <div><Embed url={a.video_url} poster={a.cover_url} title={a.title} vertical={a.video_vertical || undefined} />{a.cover_credit && <p className="mt-2 text-sm text-gris">{a.cover_credit}</p>}</div>
            ) : a.cover_url && (
              <figure className="-mx-4 sm:mx-0">
                <Image src={a.cover_url} alt={a.cover_alt} width={a.cover_width ?? 1200} height={a.cover_height ?? 750} preload fetchPriority="high" sizes="(max-width: 1024px) 100vw, 860px" className="h-auto w-full bg-humo" />
                {(a.cover_alt || a.cover_credit) && <figcaption className="mt-2 px-4 text-sm leading-snug text-gris sm:px-0">{a.cover_alt}{a.cover_credit && <span className="font-semibold"> Foto: {a.cover_credit}</span>}</figcaption>}
              </figure>
            )}
            <div className="cuerpo mt-8 max-w-[44rem]">
              {bodyParts(a.body_html).map((p, i) =>
                "ad" in p ? <AdSlot key={i} placement="in_article" className="my-8 font-sans" />
                  : "embed" in p ? <div key={i} className="font-sans"><Embed url={p.embed} title={a.title} /></div>
                  : <div key={i} className="cuerpo" dangerouslySetInnerHTML={{ __html: p.html }} />)}
            </div>

            <div className="max-w-[44rem]">
              {a.gallery.length > 0 && (
                <section aria-label="Más fotografías" className="mt-10 grid gap-5 sm:grid-cols-2">{a.gallery.map((g) => (
                  <figure key={g.url}><Image src={g.url} alt={g.alt} width={g.width} height={g.height} sizes="(max-width: 640px) 100vw, 350px" className="h-auto w-full bg-humo" /><figcaption className="mt-2 text-sm leading-snug text-gris">{g.alt}{g.credit && <span className="font-semibold"> Foto: {g.credit}</span>}</figcaption></figure>
                ))}</section>
              )}
              {a.corrections.length > 0 && (
                <section aria-labelledby="correcciones" className="mt-10 border-l-8 border-rojo bg-humo p-5" data-testid="correcciones">
                  <h2 id="correcciones" className="text-lg font-extrabold">Correcciones</h2>
                  <ul className="mt-2 flex flex-col gap-3">{a.corrections.map((c, i) => <li key={i} className="leading-snug"><time dateTime={c.date} className="font-semibold">{fmtDate(`${c.date}T12:00:00-05:00`)}.</time> {c.text}</li>)}</ul>
                </section>
              )}
              {a.sources.length > 0 && (
                <section aria-labelledby="fuentes" className="mt-10"><h2 id="fuentes" className="text-lg font-extrabold">Fuentes</h2>
                  <ul className="mt-2 flex flex-col gap-1.5">{a.sources.map((s, i) => <li key={i}>{s.url ? <a href={s.url} target="_blank" rel="noopener" className="break-words text-rojo-texto underline underline-offset-4">{s.title || s.url}</a> : s.title}</li>)}</ul></section>
              )}
              {a.tags.length > 0 && <ul className="mt-9 flex flex-wrap gap-2" aria-label="Etiquetas">{a.tags.map((t) => <li key={t.id}><Link href={`/etiqueta/${t.slug}`} className="inline-flex min-h-10 items-center bg-humo px-4 text-[0.9375rem] font-semibold hover:bg-black hover:text-white">{t.name}</Link></li>)}</ul>}
              <div className="mt-9 flex flex-col gap-3 border-t-4 border-black pt-6"><p className="text-lg font-extrabold">Comparte esta noticia</p><ShareBar url={url} title={a.title} /></div>
              {links.length > 0 && (
                <div className="en-negro mt-8 flex flex-col gap-4 bg-black p-5 text-white sm:flex-row sm:items-center sm:justify-between"><p className="text-lg font-black italic">Sigue a Noticias Sin Cuentos</p>
                  <ul className="flex flex-wrap gap-2">{links.map((l) => <li key={l.name}><a href={l.href} target="_blank" rel="noopener" className="flex h-11 items-center gap-2 bg-white/15 px-4 text-sm font-bold hover:bg-rojo hover:text-black"><BrandIcon name={l.name} />{l.label}</a></li>)}</ul></div>
              )}
            </div>
          </div>
          <aside aria-label="Más noticias" className="hidden lg:block">{side}
            {most.length > 0 && <div className={side ? "mt-10" : ""}><h2 className="border-b-4 border-black pb-2 text-lg font-black italic">Lo más leído</h2><div className="divide-y divide-linea">{most.map((m) => <div key={m.id} className="py-3.5"><TextItem a={m} /></div>)}</div></div>}</aside>
        </div>
      </article>
      {related.length > 0 && <section aria-labelledby="relacionadas" className="mt-14"><SectionTitle id="relacionadas">Noticias relacionadas</SectionTitle>
        <div className="grid gap-x-6 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">{related.map((r) => <StackCard key={r.id} a={r} size="sm" category sizes="(max-width: 640px) 100vw, 290px" />)}</div></section>}
    </div>
  );
}
