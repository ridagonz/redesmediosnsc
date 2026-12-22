import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { ArticleView } from "@/components/site/ArticleView";
import { ViewPing } from "@/components/site/ViewPing";
import { getArticle, getCurrentSlug, getMostRead, getRelated, getSettings } from "@/lib/queries";
import { absolute, SITE_URL } from "@/lib/env";
import { jsonLd } from "@/lib/html";
import { stripHtml, truncate } from "@/lib/format";

export const revalidate = 60;
export const generateStaticParams = () => [];
type P = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const a = await getArticle((await params).slug);
  if (!a) return {};
  const title = a.seo_title || a.title;
  const description = a.seo_description || a.subtitle || truncate(stripHtml(a.body_html), 155);
  const image = a.cover_og_url ? { url: a.cover_og_url, width: 1200, height: 630, alt: a.cover_alt } : { url: "/marca/og-nsc.jpg", width: 1200, height: 630, alt: "Noticias Sin Cuentos" };
  return {
    title, description, alternates: { canonical: `/noticia/${a.slug}` }, authors: [{ name: a.byline }],
    openGraph: { type: "article", title, description, url: `/noticia/${a.slug}`, siteName: "Noticias Sin Cuentos", locale: "es_CO", images: [image],
      publishedTime: a.published_at, modifiedTime: a.content_updated_at ?? a.published_at, section: a.category?.name, tags: a.tags.map((t) => t.name) },
    twitter: { card: "summary_large_image", title, description, images: [image.url] },
    // El contenido de demostración nunca debe llegar a Google como noticia
    ...(a.is_demo ? { robots: { index: false, follow: false } } : {}),
  };
}

export default async function ArticlePage({ params }: P) {
  const { slug } = await params;
  const a = await getArticle(slug);
  if (!a) {
    const now = await getCurrentSlug(slug);
    if (now && now !== slug) permanentRedirect(`/noticia/${now}`);
    notFound();
  }
  const [related, { social, site }, most] = await Promise.all([getRelated(a), getSettings(), getMostRead()]);
  const url = absolute(`/noticia/${a.slug}`);
  const team = /^(equipo|redacci[oó]n)/i.test(a.byline);
  const ld = [
    ...(a.is_demo ? [] : [{
      "@context": "https://schema.org", "@type": "NewsArticle", mainEntityOfPage: url, url, headline: truncate(a.title, 110),
      description: a.seo_description || a.subtitle || undefined, image: [a.cover_og_url, a.cover_url].filter(Boolean),
      datePublished: a.published_at, dateModified: a.content_updated_at ?? a.published_at, inLanguage: "es-CO",
      articleSection: a.category?.name, keywords: a.tags.map((t) => t.name).join(", ") || undefined, isAccessibleForFree: true,
      author: team ? { "@type": "Organization", name: a.byline, url: absolute("/equipo-editorial") } : { "@type": "Person", name: a.byline, url: absolute("/equipo-editorial") },
      publisher: { "@type": "NewsMediaOrganization", "@id": `${SITE_URL}/#organizacion`, name: site.name, logo: { "@type": "ImageObject", url: absolute("/marca/logo-nsc.png") } },
    }]),
    { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [
      { "@type": "ListItem", position: 1, name: "Inicio", item: absolute("/") },
      ...(a.category ? [{ "@type": "ListItem", position: 2, name: a.category.name, item: absolute(`/${a.category.slug}`) }] : []),
      { "@type": "ListItem", position: a.category ? 3 : 2, name: a.title, item: url }] },
  ];
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(ld) }} />
      <ArticleView a={a} related={related} social={social} most={most.filter((m) => m.id !== a.id)} />
      <ViewPing id={a.id} />
    </>
  );
}
