import Image from "next/image";
import Link from "next/link";
import { getCategories, getPagesNav, getSettings } from "@/lib/queries";
import { BrandIcon } from "@/components/BrandIcon";
import { TZ } from "@/lib/format";
import { socialLinks } from "./Blocks";

export async function Footer() {
  const [cats, pages, { site, social }] = await Promise.all([getCategories(), getPagesNav(), getSettings()]);
  const year = new Intl.DateTimeFormat("es-CO", { timeZone: TZ, year: "numeric" }).format(new Date());
  return (
    <footer className="en-negro border-t-[12px] border-rojo bg-black text-white">
      <div className="contenedor grid gap-10 py-10 md:grid-cols-[1.3fr_1fr_1fr] lg:gap-16">
        <div>
          <Image src="/marca/logo-nsc.png" alt="Logo de Noticias Sin Cuentos" width={150} height={150} className="-ml-3" />
          <p className="mt-2 max-w-[42ch] leading-snug text-white/80">{site.description}</p>
          {(site.contact_email || site.address) && <p className="mt-3 leading-snug text-white/80">{site.contact_email && <a className="underline underline-offset-4" href={`mailto:${site.contact_email}`}>{site.contact_email}</a>}{site.contact_email && site.address && <br />}{site.address}</p>}
          <ul className="mt-5 flex flex-wrap gap-2">{socialLinks(social).map((s) => <li key={s.name}><a href={s.href} target="_blank" rel="noopener" aria-label={s.label} className="grid size-11 place-items-center bg-white/15 hover:bg-rojo hover:text-black"><BrandIcon name={s.name} size={20} /></a></li>)}</ul>
        </div>
        <nav aria-label="Secciones del pie"><h2 className="text-lg font-black italic">Secciones</h2><ul className="mt-3 grid grid-cols-2 gap-x-6 md:grid-cols-1 lg:grid-cols-2">{cats.map((c) => <li key={c.id}><Link href={`/${c.slug}`} className="inline-block py-1.5 text-white/85 hover:text-white hover:underline">{c.name}</Link></li>)}</ul></nav>
        <nav aria-label="Información del medio"><h2 className="text-lg font-black italic">El medio</h2><ul className="mt-3">{pages.map((p) => <li key={p.slug}><Link href={`/${p.slug}`} className="inline-block py-1.5 text-white/85 hover:text-white hover:underline">{p.title}</Link></li>)}</ul></nav>
      </div>
      <div className="border-t border-white/25"><div className="contenedor flex flex-wrap justify-between gap-3 py-5 text-sm text-white/75"><p>© {year} {site.name}. Todos los derechos reservados.</p><a href="/rss.xml" className="underline underline-offset-4">Canal RSS</a></div></div>
    </footer>
  );
}
