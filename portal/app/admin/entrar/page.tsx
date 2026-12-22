import Image from "next/image";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/admin/LoginForm";
import { getMe } from "@/lib/server/auth";
import { isConfigured } from "@/lib/env";
export const metadata = { title: "Entrar" };
export default async function LoginPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const { volver, motivo } = await searchParams;
  // Solo rutas internas del panel: evita redirecciones a otros sitios
  const next = volver && /^\/admin(\/[\w/-]*)?$/.test(volver) && volver !== "/admin/entrar" ? volver : "/admin";
  if (isConfigured && (await getMe())) redirect(next);
  return (
    <main className="grid min-h-dvh place-items-center bg-black px-4 py-10">
      <div className="w-full max-w-sm">
        <Image src="/marca/logo-nsc.png" alt="Noticias Sin Cuentos" width={120} height={120} priority className="mx-auto mb-8" />
        <div className="border-b-8 border-rojo bg-white p-6">
          <h1 className="titular text-3xl">Entrar al panel</h1>
          {motivo === "sesion" && <p className="mt-3 text-gris">Tu sesión terminó. Entra de nuevo.</p>}
          {isConfigured ? <LoginForm next={next} /> : <p className="mt-4">Falta configurar la conexión con Supabase en las variables de entorno.</p>}
        </div>
        <p className="mt-5 text-center text-sm text-white">¿Olvidaste tu contraseña? Un administrador puede generarte una nueva en Usuarios.</p>
      </div>
    </main>
  );
}
