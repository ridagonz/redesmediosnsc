"use client";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { FileText, Files, FolderTree, Images, Inbox, LayoutDashboard, LayoutTemplate, Link2, LogOut, Megaphone, Menu, Plug, Settings, Tag, UserRound, Users, X } from "lucide-react";
import { signOut } from "@/app/admin/actions";
import { ROLE_LABEL, type Role } from "@/lib/types";

const R: Record<Role, number> = { redactor: 1, editor: 2, admin: 3 };
const ITEMS: [string, string, typeof Menu, Role][] = [
  ["/admin", "Resumen", LayoutDashboard, "redactor"], ["/admin/noticias", "Noticias", FileText, "redactor"], ["/admin/importar", "Crear desde un enlace", Link2, "redactor"],
  ["/admin/portada", "Portada", LayoutTemplate, "editor"], ["/admin/multimedia", "Multimedia", Images, "redactor"], ["/admin/categorias", "Categorías", FolderTree, "editor"], ["/admin/etiquetas", "Etiquetas", Tag, "editor"], ["/admin/mensajes", "Mensajes", Inbox, "editor"],
  ["/admin/pauta", "Pauta", Megaphone, "admin"], ["/admin/paginas", "Páginas", Files, "admin"], ["/admin/usuarios", "Usuarios", Users, "admin"], ["/admin/integraciones", "Integraciones", Plug, "admin"], ["/admin/ajustes", "Ajustes", Settings, "admin"],
];
export function Sidebar({ me, counts }: { me: { full_name: string; role: Role }; counts: { review: number; messages: number } }) {
  const path = usePathname(), [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [path]);
  const cls = "flex min-h-11 items-center gap-3 border-l-8 border-transparent px-4 text-[0.9375rem] font-semibold hover:bg-white/15 aria-[current=page]:border-rojo aria-[current=page]:bg-white/15";
  return (
    <div className="en-negro bg-black text-white lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col lg:overflow-y-auto">
      <div className="flex items-center justify-between gap-3 px-4 py-3 lg:py-5">
        <Link href="/admin" className="flex items-center gap-3 font-bold"><Image src="/marca/logo-nsc.png" alt="" width={44} height={44} />Panel NSC</Link>
        <button type="button" className="grid size-11 place-items-center lg:hidden" aria-expanded={open} aria-controls="menu-panel" aria-label={open ? "Cerrar menú" : "Abrir menú"} onClick={() => setOpen(!open)}>{open ? <X /> : <Menu />}</button>
      </div>
      <nav id="menu-panel" aria-label="Panel" className={`${open ? "block" : "hidden"} pb-4 lg:flex lg:flex-1 lg:flex-col lg:block`}>
        <ul>{ITEMS.filter((i) => R[me.role] >= R[i[3]]).map(([href, label, Icon]) => {
          const n = href === "/admin/noticias" ? counts.review : href === "/admin/mensajes" ? counts.messages : 0;
          return <li key={href}><Link href={href} className={cls} aria-current={(href === "/admin" ? path === href : path.startsWith(href)) ? "page" : undefined}><Icon size={18} />{label}{n > 0 && <span className="ml-auto rounded-sm bg-rojo px-1.5 text-sm font-bold text-black"><span className="sr-only">Pendientes: </span>{n}</span>}</Link></li>; })}</ul>
        <div className="mt-6 border-t border-white/30 pt-4 lg:mt-auto">
          <Link href="/admin/cuenta" className={cls} aria-current={path === "/admin/cuenta" ? "page" : undefined}><UserRound size={18} /><span className="min-w-0 leading-tight"><span className="block truncate">{me.full_name}</span><span className="text-sm font-normal">{ROLE_LABEL[me.role]}</span></span></Link>
          <a href="/" target="_blank" rel="noopener" className={cls}>Ver el sitio público</a>
          <form action={signOut}><button className={`${cls} w-full`}><LogOut size={18} />Salir</button></form>
        </div>
      </nav>
    </div>
  );
}
