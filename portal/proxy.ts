import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { SUPABASE_KEY, SUPABASE_URL, isConfigured } from "@/lib/env";

/** Renueva la sesión del panel y exige entrar. El rol se valida además en cada página, acción y en la base (RLS). */
export async function proxy(request: NextRequest) {
  if (!isConfigured) return NextResponse.next();
  let response = NextResponse.next({ request });
  const db = createServerClient(SUPABASE_URL, SUPABASE_KEY, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list) => {
        list.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });
  const { data } = await db.auth.getUser();
  const login = request.nextUrl.pathname === "/admin/entrar";
  if (!data.user && !login) {
    const to = request.nextUrl.clone();
    to.pathname = "/admin/entrar"; to.search = "";
    to.searchParams.set("volver", request.nextUrl.pathname);
    return NextResponse.redirect(to);
  }
  return response;
}
export const config = { matcher: ["/admin/:path*"] };
