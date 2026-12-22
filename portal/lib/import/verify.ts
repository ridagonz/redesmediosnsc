import { stripHtml } from "@/lib/format";

export type Warning = { level: "alto" | "medio"; text: string };
const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/&quot;/g, '"').replace(/&amp;/g, "&").replace(/[^a-z0-9]+/g, " ").trim();
const WORDS: Record<string, number> = { un: 1, uno: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, once: 11, doce: 12, trece: 13, catorce: 14, quince: 15, dieciseis: 16, veinte: 20, treinta: 30, cuarenta: 40, cincuenta: 50, cien: 100, mil: 1000 };
const digits = (s: string) => [...s.matchAll(/\d+(?:[.,]\d+)*/g)].map((m) => m[0].replace(/[.,]/g, ""));

/**
 * Controles independientes de la IA. Comparan el borrador contra la fuente y señalan
 * citas, cifras y nombres que no aparecen en ella, y frases copiadas.
 */
export function verifyDraft(draft: { title: string; subtitle: string; body_html: string }, source: string): Warning[] {
  const plain = [draft.title, draft.subtitle, stripHtml(draft.body_html)].join(". ").replace(/&quot;/g, '"').replace(/&amp;/g, "&");
  const src = ` ${norm(source)} `, out: Warning[] = [];

  for (const m of plain.matchAll(/[“"«]([^”"»]{12,600})[”"»]/g))
    if (!src.includes(` ${norm(m[1])} `)) out.push({ level: "alto", text: `Cita que no aparece textual en la fuente: “${m[1].slice(0, 140)}”` });

  const known = new Set([...digits(source), ...src.split(" ").filter((w) => w in WORDS).map((w) => String(WORDS[w]))]);
  const odd = [...new Set(digits(plain))].filter((d) => !known.has(d));
  if (odd.length) out.push({ level: "alto", text: `Cifras que no están en la fuente: ${odd.slice(0, 12).join(", ")}` });

  const names = new Set<string>();
  for (const m of plain.matchAll(/(?<![.!?:“"«]\s|^)\b([A-ZÁÉÍÓÚÑ][a-záéíóúñü]+(?:\s+(?:de|del|la|los|las|y)\s+|\s+)[A-ZÁÉÍÓÚÑ][a-záéíóúñü]+(?:\s+[A-ZÁÉÍÓÚÑ][a-záéíóúñü]+)*)/g))
    if (!src.includes(` ${norm(m[1])} `) && !norm(m[1]).split(" ").every((w) => src.includes(` ${w} `))) names.add(m[1]);
  if (names.size) out.push({ level: "alto", text: `Nombres que no están en la fuente: ${[...names].slice(0, 8).join(", ")}` });

  // Las citas entre comillas pueden coincidir; el resto no debe repetir 12 palabras seguidas
  const own = norm(plain.replace(/[“"«][^”"»]*[”"»]/g, " | ")).split(" ");
  let copied = 0, sample = "";
  for (let i = 0; i + 12 <= own.length; i++) { const g = own.slice(i, i + 12).join(" "); if (src.includes(` ${g} `)) { copied++; sample ||= g; } }
  if (copied) out.push({ level: copied > 25 ? "alto" : "medio", text: `Frases casi iguales a la fuente. Reescribe, por ejemplo: “${sample}…”` });
  return out;
}
