import "server-only";
import fs from "node:fs";
import path from "node:path";
import type { Dataset, EnrichedPost, Platform, Format, Profile } from "./types";

let cache: { ds: Dataset; posts: EnrichedPost[] } | null = null;

function load() {
  if (cache) return cache;
  const file = path.join(process.cwd(), "data", "dataset.json");
  const ds = JSON.parse(fs.readFileSync(file, "utf-8")) as Dataset;
  const accById = new Map(ds.accounts.map((a) => [a.id, a]));
  const posts: EnrichedPost[] = ds.posts.map((p) => {
    const acc = accById.get(p.a)!;
    const engagement = p.re + p.cm + p.s + p.sv + p.rp;
    const date = p.t.slice(0, 10);
    const hour = Number(p.t.slice(11, 13));
    const jsDow = new Date(date + "T12:00:00Z").getUTCDay(); // 0 domingo
    return {
      ...p,
      profile: acc.profile,
      platform: acc.platform,
      engagement,
      er: p.r ? engagement / p.r : 0,
      date,
      month: date.slice(0, 7),
      hour,
      dow: (jsDow + 6) % 7,
    };
  });
  cache = { ds, posts };
  return cache;
}

export interface Scope {
  /** null = acceso total (staff o modo sin login) */
  allowedProfiles: string[] | null;
}

export function getDataset(scope: Scope) {
  const { ds, posts } = load();
  const allow = scope.allowedProfiles ? new Set(scope.allowedProfiles) : null;
  const ok = (slug: string) => !allow || allow.has(slug);
  return {
    generatedAt: ds.generated_at,
    coverage: ds.coverage,
    profiles: ds.profiles.filter((p) => ok(p.slug)),
    accounts: ds.accounts.filter((a) => ok(a.profile)),
    summaries: ds.summaries.filter((s) => ok(s.profile)),
    posts: posts.filter((p) => ok(p.profile)),
  };
}

export type Data = ReturnType<typeof getDataset>;

export interface Filters {
  month: string | "all";
  profile?: string;
  platform?: Platform;
  format?: Format;
}

export function availableMonths(data: Data) {
  return Array.from(new Set(data.posts.map((p) => p.month))).sort().reverse();
}

export function prevMonth(m: string) {
  const [y, mm] = m.split("-").map(Number);
  const d = new Date(Date.UTC(y, mm - 2, 1));
  return d.toISOString().slice(0, 7);
}

export function filterPosts(data: Data, f: Filters) {
  return data.posts.filter(
    (p) =>
      (f.month === "all" || p.month === f.month) &&
      (!f.profile || p.profile === f.profile) &&
      (!f.platform || p.platform === f.platform) &&
      (!f.format || p.f === f.format),
  );
}

export interface Totals {
  posts: number;
  views: number;
  reach: number;
  reactions: number;
  comments: number;
  shares: number;
  saves: number;
  clicks: number;
  follows: number;
  engagement: number;
  er: number;
  avgViews: number;
}

export function totals(posts: EnrichedPost[]): Totals {
  const t = posts.reduce(
    (a, p) => {
      a.views += p.v;
      a.reach += p.r;
      a.reactions += p.re;
      a.comments += p.cm;
      a.shares += p.s;
      a.saves += p.sv;
      a.clicks += p.ck;
      a.follows += p.fl;
      a.engagement += p.engagement;
      return a;
    },
    { posts: posts.length, views: 0, reach: 0, reactions: 0, comments: 0, shares: 0, saves: 0, clicks: 0, follows: 0, engagement: 0, er: 0, avgViews: 0 },
  );
  t.er = t.reach ? t.engagement / t.reach : 0;
  t.avgViews = t.posts ? t.views / t.posts : 0;
  return t;
}

export function groupBy<T, K extends string>(arr: T[], key: (x: T) => K) {
  const m = new Map<K, T[]>();
  for (const x of arr) {
    const k = key(x);
    const l = m.get(k);
    if (l) l.push(x);
    else m.set(k, [x]);
  }
  return m;
}

/** Serie semanal (lunes) por perfil, según fecha de publicación */
export function weeklySeries(posts: EnrichedPost[], profiles: Profile[], metric: (p: EnrichedPost) => number) {
  const weekOf = (d: string) => {
    const dt = new Date(d + "T12:00:00Z");
    const dow = (dt.getUTCDay() + 6) % 7;
    dt.setUTCDate(dt.getUTCDate() - dow);
    return dt.toISOString().slice(0, 10);
  };
  const rows = new Map<string, Record<string, number | string>>();
  for (const p of posts) {
    const w = weekOf(p.date);
    let r = rows.get(w);
    if (!r) {
      r = { week: w };
      for (const pr of profiles) r[pr.slug] = 0;
      rows.set(w, r);
    }
    r[p.profile] = (r[p.profile] as number) + metric(p);
  }
  return Array.from(rows.values()).sort((a, b) => String(a.week).localeCompare(String(b.week)));
}

export function monthlySeries(posts: EnrichedPost[]) {
  const g = groupBy(posts, (p) => p.month);
  return Array.from(g.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, ps]) => ({ month, ...totals(ps) }));
}

export function heatmap(posts: EnrichedPost[], metric: (p: EnrichedPost) => number = (p) => p.v) {
  const cells: { dow: number; hour: number; count: number; total: number; avg: number }[] = [];
  for (let d = 0; d < 7; d++) for (let h = 0; h < 24; h++) cells.push({ dow: d, hour: h, count: 0, total: 0, avg: 0 });
  for (const p of posts) {
    const c = cells[p.dow * 24 + p.hour];
    c.count++;
    c.total += metric(p);
  }
  for (const c of cells) c.avg = c.count ? c.total / c.count : 0;
  return cells;
}

export function byFormat(posts: EnrichedPost[]) {
  const g = groupBy(posts, (p) => `${p.platform}|${p.f}`);
  return Array.from(g.entries())
    .map(([k, ps]) => {
      const [platform, format] = k.split("|");
      return { platform: platform as Platform, format: format as Format, ...totals(ps) };
    })
    .sort((a, b) => b.views - a.views);
}

/** Mes por defecto: el último mes completo con datos (si el último está en curso, el anterior). */
export function defaultMonth(data: Data, months: string[]) {
  if (!months.length) return "all";
  const ends = Object.values(data.coverage).map((c) => c.to).sort();
  const end = ends[ends.length - 1];
  if (end && end.slice(0, 7) === months[0] && Number(end.slice(8, 10)) < 26 && months[1]) return months[1];
  return months[0];
}

export function parseFilters(sp: Record<string, string | string[] | undefined>, months: string[], fallback?: string): Filters {
  const s = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : undefined);
  const m = s("mes");
  return {
    month: m === "all" ? "all" : m && months.includes(m) ? m : fallback ?? months[0] ?? "all",
    profile: s("perfil") || undefined,
    platform: (s("red") as Platform) || undefined,
    format: (s("formato") as Format) || undefined,
  };
}
