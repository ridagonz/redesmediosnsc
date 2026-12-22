import { Footer } from "@/components/site/Footer";
import { Header } from "@/components/site/Header";
import { AdSlot } from "@/components/site/Ads";
import { Ticker } from "@/components/site/Ticker";
import { Tracking } from "@/components/site/Tracking";
import { socialLinks } from "@/components/site/Blocks";
import { getAds, getBreaking, getCategories, getSettings } from "@/lib/queries";
import { absolute, isConfigured, SITE_URL } from "@/lib/env";
import { jsonLd } from "@/lib/html";
import type { Metadata } from "next";

export async function generateMetadata(): Promise<Metadata> {
  if (!isConfigured) return {};
  const { site, tracking } = await getSettings();
  return {
    title: { default: `${site.name} | Noticias de Colombia y el mundo`, template: `%s | ${site.name}` },
    description: site.description,
    alternates: { types: { "application/rss+xml": `${SITE_URL}/rss.xml` } },
    openGraph: { siteName: site.name, locale: "es_CO", type: "website", images: [{ url: "/marca/og-nsc.jpg", width: 1200, height: 630 }] },
    twitter: { card: "summary_large_image" },
    robots: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1, "max-video-preview": -1 },
    verification: tracking.search_console ? { google: tracking.search_console } : undefined,
  };
}

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  if (!isConfigured) {
    return <main className="contenedor py-24"><h1 className="titular text-4xl">El portal aún no está conectado a su base de datos</h1><p className="mt-4 max-w-prose text-lg">Configura las variables de Supabase siguiendo docs/INSTALACION.md y vuelve a desplegar.</p></main>;
  }
  const [cats, breaking, { site, social, tracking }, ads] = await Promise.all([getCategories(), getBreaking(), getSettings(), getAds()]);
  const links = socialLinks(social);
  const org = {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "NewsMediaOrganization", "@id": `${SITE_URL}/#organizacion`, name: site.name, url: SITE_URL,
        logo: { "@type": "ImageObject", url: absolute("/marca/logo-nsc.png"), width: 512, height: 512 },
        sameAs: links.filter((l) => l.name !== "whatsapp").map((l) => l.href), ...(site.contact_email ? { email: site.contact_email } : {}),
        publishingPrinciples: absolute("/politica-editorial"), correctionsPolicy: absolute("/politica-de-correcciones") },
      { "@type": "WebSite", "@id": `${SITE_URL}/#sitio`, name: site.name, url: SITE_URL, inLanguage: "es-CO", publisher: { "@id": `${SITE_URL}/#organizacion` } },
    ],
  };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(org) }} />
      <Header siteName={site.name} nav={cats.filter((c) => c.show_in_menu).map(({ name, slug }) => ({ name, slug }))} social={links.filter((l) => ["facebook", "instagram", "tiktok", "whatsapp"].includes(l.name))} />
      {site.ticker_enabled && breaking.length > 0 && <Ticker items={breaking.map(({ slug, title }) => ({ slug, title }))} />}
      <AdSlot placement="top" className="py-4" />
      <main id="contenido">{children}</main>
      <Footer />
      <Tracking ga4={tracking.ga4} gtm={tracking.gtm} ads={ads.some((a) => a.kind === "adsense") && Boolean(tracking.adsense_client)} />
    </>
  );
}
