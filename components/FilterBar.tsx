"use client";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { monthLabel, FORMAT_LABEL } from "@/lib/format";
import type { Format } from "@/lib/types";

interface Props {
  months: string[];
  month: string;
  profiles?: { slug: string; name: string }[];
  profile?: string;
  platform?: string;
  format?: string;
  formats?: Format[];
  sort?: { value: string; options: { value: string; label: string }[] };
  allowAll?: boolean;
  hidePlatform?: boolean;
}

export default function FilterBar(p: Props) {
  const router = useRouter();
  const path = usePathname();
  const sp = useSearchParams();
  const set = (k: string, v: string) => {
    const q = new URLSearchParams(sp.toString());
    if (v) q.set(k, v);
    else q.delete(k);
    q.delete("p");
    router.push(`${path}?${q.toString()}`);
  };
  return (
    <div className="filters">
      <select value={p.month} onChange={(e) => set("mes", e.target.value)} aria-label="Mes">
        {p.allowAll !== false && <option value="all">Todo el periodo</option>}
        {p.months.map((m) => (
          <option key={m} value={m}>
            {monthLabel(m, true)}
          </option>
        ))}
      </select>
      {p.profiles && (
        <select value={p.profile ?? ""} onChange={(e) => set("perfil", e.target.value)} aria-label="Perfil">
          <option value="">Todos los perfiles</option>
          {p.profiles.map((x) => (
            <option key={x.slug} value={x.slug}>
              {x.name}
            </option>
          ))}
        </select>
      )}
      {!p.hidePlatform && (
        <select value={p.platform ?? ""} onChange={(e) => set("red", e.target.value)} aria-label="Red">
          <option value="">FB + IG</option>
          <option value="facebook">Facebook</option>
          <option value="instagram">Instagram</option>
        </select>
      )}
      {p.formats && (
        <select value={p.format ?? ""} onChange={(e) => set("formato", e.target.value)} aria-label="Formato">
          <option value="">Todos los formatos</option>
          {p.formats.map((f) => (
            <option key={f} value={f}>
              {FORMAT_LABEL[f]}
            </option>
          ))}
        </select>
      )}
      {p.sort && (
        <select value={p.sort.value} onChange={(e) => set("orden", e.target.value)} aria-label="Ordenar">
          {p.sort.options.map((o) => (
            <option key={o.value} value={o.value}>
              Ordenar: {o.label}
            </option>
          ))}
        </select>
      )}
    </div>
  );
}
