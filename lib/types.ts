export type Platform = "facebook" | "instagram" | "tiktok";
export type Format = "image" | "video" | "reel" | "carousel" | "story" | "text" | "link" | "live" | "other";

export interface Profile {
  slug: string;
  name: string;
  portfolio: string | null;
  region: string | null;
  color: string;
}

export interface Account {
  id: string; // "<slug>:<platform>"
  profile: string;
  platform: Platform;
  external_id: string | null;
  username: string | null;
}

/** Publicación en formato compacto (ver importer/build_dataset.py) */
export interface Post {
  id: string;
  a: string; // account id
  f: Format;
  t: string; // ISO con offset -05:00
  c: string;
  u: string | null;
  v: number; // visualizaciones
  r: number; // alcance / espectadores
  re: number; // reacciones (FB) o me gusta (IG)
  cm: number;
  s: number;
  sv: number;
  ck: number;
  fl: number;
  rp: number;
  nv: number;
  pv: number;
  aw: number | null;
  lk: number;
  sh: number;
  d: number;
  th?: string; // miniatura en /thumbs
}

export interface Summary {
  profile: string;
  platform: Platform;
  from: string;
  to: string;
  source: string;
  metrics: Record<string, number>;
  formats_views?: Record<string, number>;
  formats_interactions?: Record<string, number>;
  content_published?: Record<string, number>;
  notes?: string;
}

export interface Dataset {
  generated_at: string;
  coverage: Record<string, { from: string; to: string }>;
  profiles: Profile[];
  accounts: Account[];
  summaries: Summary[];
  posts: Post[];
}

export interface EnrichedPost extends Post {
  profile: string;
  platform: Platform;
  engagement: number;
  er: number; // engagement / alcance
  date: string; // YYYY-MM-DD (hora Colombia)
  month: string; // YYYY-MM
  hour: number;
  dow: number; // 0 = lunes
}
