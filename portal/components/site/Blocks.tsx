import Link from "next/link";
import type { Card, Category, HomeBlock, Social } from "@/lib/types";
import { getCards, getMostRead } from "@/lib/queries";
import { deptSlug } from "@/lib/departments";
import { BrandIcon, type Brand } from "@/components/BrandIcon";
import { articleHref, Cover, Flags, Headline, Meta, RowCard, SectionTitle, StackCard, TextItem } from "./Cards";
import { AdSlot } from "./Ads";
import { Embed } from "./Embed";
import { Latest } from "./Latest";

const THIRD = "(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 400px";
const HALF = "(max-width: 1024px) 100vw, 620px";

export const socialLinks = (s: Social) =>
  ([["facebook", "Facebook"], ["instagram", "Instagram"], ["tiktok", "TikTok"], ["whatsapp", "WhatsApp"], ["x", "X"], ["youtube", "YouTube"]] as [Brand & keyof Social, string][])
    .filter(([k]) => /^https?:\/\//.test(s[k] ?? "")).map(([name, label]) => ({ name, label, href: s[name] }));

const WIDE: Record<number, string> = { 1: "", 2: "sm:grid-cols-2", 3: "sm:grid-cols-2 lg:grid-cols-3", 4: "sm:grid-cols-2 lg:grid-cols-4" };

function CategoryLayout({ layout, items }: { layout: HomeBlock["layout"]; items: Card[] }) {
  // Una nota pagada nunca encabeza una sección informativa
  const first = items.find((i) => !i.is_sponsored) ?? items[0], rest = items.filter((i) => i !== first);
  if (layout === "lead_four") return (
    <div className="grid gap-x-8 gap-y-8 lg:grid-cols-[1.15fr_1fr]">
      <StackCard a={first} size="xl" sizes={HALF} summary />
      <div className="grid content-start gap-x-6 gap-y-7 sm:grid-cols-2">{rest.slice(0, 4).map((a) => <StackCard key={a.id} a={a} size="sm" sizes="(max-width: 640px) 100vw, 290px" />)}</div>
    </div>
  );
  if (layout === "columns") return (
    <div className="grid gap-x-10 gap-y-8 lg:grid-cols-[1fr_1fr_1fr]">
      <div className="lg:col-span-2"><div className="grid gap-6 bg-humo sm:grid-cols-2">
        <Link href={articleHref(first)} tabIndex={-1} aria-hidden="true" className="contents"><BlockCover a={first} /></Link>
        <div className="flex flex-col justify-center gap-3 p-5 pt-0 sm:py-6 sm:pl-0"><Meta a={first} category={false} /><Headline a={first} size="lg" /><p className="font-serif text-[1.0625rem] leading-snug text-gris">{first.subtitle}</p><Flags a={first} /></div>
      </div></div>
      <div className="flex flex-col divide-y divide-linea">{rest.slice(0, 4).map((a) => <div key={a.id} className="py-4 first:pt-0"><TextItem a={a} category={false} /></div>)}</div>
    </div>
  );
  if (layout === "feature") return (
    <div className="grid gap-x-8 gap-y-8 lg:grid-cols-[1.7fr_1fr]">
      <article className="relative flex flex-col bg-black text-white lg:min-h-[27rem]">
        <Link href={articleHref(first)} tabIndex={-1} aria-hidden="true" className="contents"><BlockCover a={first} big /></Link>
        <div className="border-l-[12px] border-rojo bg-black p-5 lg:absolute lg:bottom-0 lg:left-0 lg:w-3/4"><Meta a={first} category={false} dark /><div className="mt-2"><Headline a={first} size="lg" /></div><Flags a={first} dark /></div>
      </article>
      <div className="flex flex-col gap-6">{rest.slice(0, 3).map((a) => <RowCard key={a.id} a={a} category={false} />)}</div>
    </div>
  );
  if (layout === "media") return (
    <div className={`grid gap-x-6 gap-y-8 ${WIDE[Math.min(items.length, 4)]}`}>{[first, ...rest].slice(0, 4).map((a) => <StackCard key={a.id} a={a} size="md" sizes={items.length < 3 ? HALF : THIRD} ratio={items.length < 3 ? "aspect-[16/10]" : "aspect-[4/5]"} />)}</div>
  );
  // Filas completas: 6, 4, 3, 2 o 1 noticia, sin tarjetas sueltas al final
  const n = items.length >= 6 ? 6 : items.length === 5 ? 3 : items.length;
  return <div className={`grid gap-x-8 gap-y-9 ${n === 6 ? WIDE[3] : WIDE[n]}`}>{[first, ...rest].slice(0, n).map((a, i) => <StackCard key={a.id} a={a} size="md" sizes={THIRD} summary={i < 3} />)}</div>;
}
const BlockCover = ({ a, big = false }: { a: Card; big?: boolean }) =>
  big ? <div className="lg:absolute lg:inset-0 lg:[&>div]:h-full lg:[&>div]:!aspect-auto"><Cover a={a} sizes="(max-width: 1024px) 100vw, 780px" /></div>
    : <Cover a={a} sizes="(max-width: 640px) 100vw, 410px" ratio="aspect-[16/10] sm:aspect-auto sm:min-h-72" />;

export async function HomeSection({ block, categories, social, skip }: { block: HomeBlock; categories: Category[]; social: Social; skip: string[] }) {
  const wrap = (children: React.ReactNode, cls = "") => <section aria-labelledby={`b-${block.id}`} className={`contenedor py-8 lg:py-10 ${cls}`} data-bloque={block.type}>{children}</section>;
  const id = `b-${block.id}`;

  if (block.type === "latest") {
    const { items, total } = await getCards({ limit: 8 });
    if (!items.length) return null;
    const ad = await AdSlot({ placement: "sidebar" });
    return wrap(<><SectionTitle id={id}>{block.title}</SectionTitle>
      <div className={ad ? "grid gap-10 lg:grid-cols-[1fr_300px]" : ""}><Latest initial={items} total={total} columns={ad ? 1 : 2} />{ad && <div className="hidden lg:block"><div className="sticky top-20">{ad}</div></div>}</div></>);
  }

  if (block.type === "most_read") {
    const items = await getMostRead();
    if (!items.length) return null;
    return (
      <section aria-labelledby={id} className="en-negro bg-black text-white" data-bloque="most_read">
        <div className="contenedor py-10"><SectionTitle id={id} dark>{block.title}</SectionTitle>
          <ol className="grid gap-x-7 gap-y-6 sm:grid-cols-2 lg:grid-cols-5">{items.map((a, i) => (
            <li key={a.id} className="grid grid-cols-[3.4rem_1fr] content-start items-start lg:grid-cols-1">
              <span aria-hidden className="text-[3.6rem] font-black italic leading-[0.85] tracking-tighter text-rojo lg:text-[5rem]">{i + 1}</span>
              <div className="flex flex-col gap-1.5 lg:mt-3"><Headline a={a} size="sm" /><Meta a={a} dark /><Flags a={a} dark /></div>
            </li>))}</ol>
        </div>
      </section>
    );
  }

  if (block.type === "category") {
    const cat = categories.find((c) => c.id === block.category_id);
    if (!cat) return null;
    const { items } = await getCards({ categoryId: cat.id, limit: 6 });
    if (!items.length) return null;
    // Lo que ya abre la portada baja en su sección para no repetir la misma foto grande
    const ordered = [...items.filter((i) => !skip.includes(i.id)), ...items.filter((i) => skip.includes(i.id))];
    return wrap(<><SectionTitle id={id} href={`/${cat.slug}`}>{block.title}</SectionTitle><CategoryLayout layout={block.layout} items={ordered} /></>);
  }

  if (block.type === "regions") {
    const { items } = await getCards({ regions: true, limit: 60 });
    const groups = [...Map.groupBy(items, (a) => a.department!)].slice(0, 4);
    if (!groups.length) return null;
    const cat = categories.find((c) => c.kind === "regions");
    return (
      <section aria-labelledby={id} className="bg-humo" data-bloque="regions"><div className="contenedor py-10">
        <SectionTitle id={id} href={cat && `/${cat.slug}`}>{block.title}</SectionTitle>
        <div className="grid gap-x-7 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">{groups.map(([dept, list]) => (
          <div key={dept} className="flex flex-col gap-4">
            <h3><Link href={`/regiones/${deptSlug(dept)}`} className="sesgo ml-1 text-lg font-extrabold text-white [--fondo:#000] hover:[--fondo:var(--color-rojo)] hover:text-black">{dept}</Link></h3>
            <StackCard a={list[0]} size="md" sizes={THIRD} />
            {list.slice(1, 3).map((a) => <div key={a.id} className="border-t border-black/25 pt-3"><TextItem a={a} category={false} /></div>)}
          </div>))}</div>
      </div></section>
    );
  }

  if (block.type === "videos") {
    const { items } = await getCards({ video: true, vertical: true, limit: 8 });
    if (!items.length) return null;
    const cat = categories.find((c) => c.kind === "video");
    return (
      <section aria-labelledby={id} className="en-negro bg-black text-white" data-bloque="videos"><div className="contenedor py-10">
        <SectionTitle id={id} href={cat && `/${cat.slug}`} dark>{block.title}</SectionTitle>
        <VideoRail items={items} />
      </div></section>
    );
  }

  const links = socialLinks(social);
  if (!links.length) return null;
  return (
    <section aria-labelledby={id} className="bg-rojo text-black" data-bloque="social"><div className="contenedor grid items-center gap-6 py-10 lg:grid-cols-[1fr_1.5fr]">
      <div><h2 id={id} className="text-[2rem] font-black italic leading-none tracking-tight md:text-[2.6rem]">{block.title}</h2><p className="mt-3 max-w-[38ch] text-lg font-medium leading-snug">Las noticias del día, primero en tus redes. Busca las cuentas oficiales de Noticias Sin Cuentos.</p></div>
      <ul className="flex flex-wrap gap-3 lg:justify-end">{links.map((l) => (
        <li key={l.name}><a href={l.href} target="_blank" rel="noopener" className="en-negro flex h-16 items-center gap-3 bg-black px-6 text-lg font-extrabold text-white hover:bg-white hover:text-black"><BrandIcon name={l.name} size={26} />{l.label}</a></li>))}</ul>
    </div></section>
  );
}

export const VideoRail = ({ items }: { items: Card[] }) => (
  <ul className="sin-barra -mx-4 flex snap-x snap-mandatory scroll-px-4 gap-4 overflow-x-auto px-4 pb-2 lg:mx-0 lg:scroll-px-0 lg:px-0" tabIndex={0} aria-label="Videos verticales">
    {items.map((a) => (
      <li key={a.id} className="w-[66vw] max-w-64 shrink-0 snap-start sm:w-60 lg:w-[calc((100%-4rem)/5)] lg:max-w-none">
        <Embed url={a.video_url!} poster={a.cover_url} title={a.title} vertical fill />
        <div className="mt-3 flex flex-col gap-1.5"><Headline a={a} size="sm" /><Meta a={a} dark /><Flags a={a} dark /></div>
      </li>))}
  </ul>
);
