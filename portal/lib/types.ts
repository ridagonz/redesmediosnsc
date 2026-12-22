export type Role = "admin" | "editor" | "redactor";
export type Status = "draft" | "review" | "scheduled" | "published" | "archived";
export type Category = {
  id: string; name: string; slug: string; description: string | null;
  kind: "normal" | "video" | "regions"; position: number; show_in_menu: boolean;
};
export type Tag = { id: string; name: string; slug: string };
export type GalleryImage = { url: string; alt: string; credit: string; width: number; height: number };
export type Source = { title: string; url: string };
export type Correction = { date: string; text: string };

/** Lo que necesita una tarjeta o titular en portada. */
export type Card = {
  id: string; slug: string; title: string; subtitle: string; published_at: string;
  cover_url: string | null; cover_alt: string; cover_width: number | null; cover_height: number | null;
  video_url: string | null; video_vertical: boolean; department: string | null; city: string | null;
  is_sponsored: boolean; sponsor_name: string | null; is_demo: boolean; is_breaking: boolean;
  category: { name: string; slug: string } | null;
};
export type Article = Card & {
  body_html: string; byline: string; cover_og_url: string | null; cover_credit: string;
  gallery: GalleryImage[]; sources: Source[]; corrections: Correction[];
  seo_title: string | null; seo_description: string | null; content_updated_at: string | null;
  tags: Tag[];
};
export type HomeBlock = {
  id: string; type: "latest" | "most_read" | "category" | "regions" | "videos" | "social";
  title: string; category_id: string | null; position: number; enabled: boolean;
  layout: "lead_four" | "grid" | "columns" | "feature" | "media";
};
export type Site = {
  name: string; description: string; contact_email: string; address: string; ticker_enabled: boolean;
};
export type Social = Record<"facebook" | "instagram" | "tiktok" | "whatsapp" | "x" | "youtube", string>;
export type Tracking = { ga4: string; gtm: string; search_console: string; adsense_client: string };
export type Placement = "top" | "below_carousel" | "sidebar" | "between_blocks" | "in_article";
export type Ad = {
  id: string; placement: Placement; kind: "image" | "adsense"; name: string;
  image_url: string | null; image_width: number | null; image_height: number | null;
  mobile_image_url: string | null; adsense_slot: string | null;
};
export type Media = {
  id: string; kind: "image" | "video"; path: string; url: string; og_url: string | null; alt: string; credit: string;
  rights: string; source_url: string | null; width: number | null; height: number | null; bytes: number | null;
  mime: string | null; is_demo: boolean; created_at: string; uploaded_by: string | null;
};
export const STATUS_LABEL: Record<Status, string> = {
  draft: "Borrador", review: "En revisión", scheduled: "Programada", published: "Publicada", archived: "Archivada",
};
export const ROLE_LABEL: Record<Role, string> = { admin: "Administrador", editor: "Editor", redactor: "Redactor" };
export const RIGHTS_LABEL: Record<string, string> = {
  propia: "Propia", cedida: "Cedida con autorización", licenciada: "Licencia comprada (banco o agencia)",
  creative_commons: "Creative Commons", dominio_publico: "Dominio público", oficial: "Fuente oficial (prensa)",
};
