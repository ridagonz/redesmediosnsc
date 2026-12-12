import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";
import { authEnabled, supabaseServer } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Seguimiento de redes · Red de noticias",
  description: "Dashboard de seguimiento de perfiles de noticias regionales",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  let email: string | null = null;
  if (authEnabled) {
    const sb = await supabaseServer();
    const { data } = (await sb?.auth.getUser()) ?? { data: { user: null } };
    email = data.user?.email ?? null;
  }
  const loggedOut = authEnabled && !email;
  return (
    <html lang="es">
      <body>
        {loggedOut ? (
          children
        ) : (
          <div className="shell">
            <aside className="side">
              <div className="brand">
                Seguimiento de redes
                <small>Red de noticias regionales</small>
              </div>
              <nav className="nav">
                <Link href="/">Resumen de red</Link>
                <Link href="/contenido">Contenido</Link>
                <Link href="/engagement">Engagement</Link>
                <Link href="/comparativo">Comparativo</Link>
                <Link href="/perfiles">Perfiles</Link>
                <div className="sep">Gestión</div>
                <Link href="/informes">Informe mensual</Link>
                <Link href="/datos">Datos y cargas</Link>
              </nav>
              <div className="foot">
                {email ? (
                  <form action="/auth/signout" method="post">
                    <div>{email}</div>
                    <button type="submit">Cerrar sesión</button>
                  </form>
                ) : (
                  <div>Modo local (sin login)</div>
                )}
              </div>
            </aside>
            <main>{children}</main>
          </div>
        )}
      </body>
    </html>
  );
}
