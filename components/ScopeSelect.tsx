"use client";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

export default function ScopeSelect({ profiles, value, allowNetwork }: { profiles: { slug: string; name: string }[]; value: string; allowNetwork: boolean }) {
  const router = useRouter();
  const path = usePathname();
  const sp = useSearchParams();
  return (
    <select
      className="input"
      value={value}
      aria-label="Alcance del informe"
      onChange={(e) => {
        const q = new URLSearchParams(sp.toString());
        if (e.target.value) q.set("perfil", e.target.value);
        else q.delete("perfil");
        router.push(`${path}?${q.toString()}`);
      }}
    >
      {allowNetwork && <option value="">Red completa</option>}
      {profiles.map((p) => (
        <option key={p.slug} value={p.slug}>{p.name}</option>
      ))}
    </select>
  );
}
