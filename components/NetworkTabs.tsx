"use client";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

const OPTS = [
  { v: "", l: "Todas las redes" },
  { v: "facebook", l: "Facebook" },
  { v: "instagram", l: "Instagram" },
];

export default function NetworkTabs({ value, counts }: { value?: string; counts: Record<string, number> }) {
  const router = useRouter();
  const path = usePathname();
  const sp = useSearchParams();
  const go = (v: string) => {
    const q = new URLSearchParams(sp.toString());
    if (v) q.set("red", v);
    else q.delete("red");
    router.push(`${path}?${q.toString()}`);
  };
  const cur = value ?? "";
  const label = cur === "facebook" ? `Facebook · ${counts.facebook} páginas` : cur === "instagram" ? `Instagram · ${counts.instagram} cuentas` : "todas las redes (consolidado Facebook + Instagram)";
  return (
    <div className="netbar">
      <div className="seg2" role="group" aria-label="Red">
        {OPTS.map((o) => (
          <button key={o.v} className={cur === o.v ? "on" : ""} aria-pressed={cur === o.v} onClick={() => go(o.v)}>
            {o.l}
          </button>
        ))}
      </div>
      <span className="small muted">Viendo: <b>{label}</b></span>
    </div>
  );
}
