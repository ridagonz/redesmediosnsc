// npm run respaldo  ->  respaldos/AAAA-MM-DD-HHMM/ (tablas en JSON + archivos de Multimedia)
import fs from "node:fs/promises";
import path from "node:path";
import { db, ok } from "./_db.mjs";
const TABLES = { profiles: "id", categories: "id", tags: "id", media: "id", articles: "id", article_tags: "article_id,tag_id", article_slugs: "slug", article_revisions: "id", carousel_items: "position", home_blocks: "id", settings: "key", pages: "slug", ads: "id", submissions: "id", view_daily: "article_id,day" };
const dir = path.join("respaldos", new Date().toISOString().slice(0, 16).replace("T", "-").replace(":", ""));
await fs.mkdir(path.join(dir, "media"), { recursive: true });
for (const [t, keys] of Object.entries(TABLES)) {
  const rows = [];
  for (let from = 0; ; from += 500) {
    let q = db.from(t).select("*"); for (const k of keys.split(",")) q = q.order(k);
    const part = ok(await q.range(from, from + 499), t); rows.push(...part); if (part.length < 500) break;
  }
  await fs.writeFile(path.join(dir, `${t}.json`), JSON.stringify(rows, null, 1));
  console.log(`${t}: ${rows.length}`);
}
const files = JSON.parse(await fs.readFile(path.join(dir, "media.json"), "utf8")).flatMap((m) => [m.path, m.og_path]).filter(Boolean);
let bad = 0;
for (let i = 0; i < files.length; i += 8) await Promise.all(files.slice(i, i + 8).map(async (p) => {
  const { data, error } = await db.storage.from("media").download(p);
  if (error) { bad++; console.error(`No se descargó ${p}`); return; }
  const to = path.join(dir, "media", p); await fs.mkdir(path.dirname(to), { recursive: true }); await fs.writeFile(to, Buffer.from(await data.arrayBuffer()));
}));
console.log(`Archivos: ${files.length - bad} de ${files.length}\nRespaldo en ${dir}. Contiene datos personales (mensajes): guárdalo en un lugar privado.`);
if (bad) process.exit(1);
