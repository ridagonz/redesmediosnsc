import "server-only";
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import { SUPABASE_KEY, SUPABASE_URL } from "@/lib/env";

/** Cliente con la sesión del usuario del panel: todas las escrituras pasan por RLS. */
export async function userDb() {
  const jar = await cookies();
  return createServerClient(SUPABASE_URL, SUPABASE_KEY, {
    cookies: {
      getAll: () => jar.getAll(),
      setAll: (list) => {
        try {
          list.forEach(({ name, value, options }) => jar.set(name, value, options));
        } catch {
          // Los componentes de servidor no pueden escribir cookies; proxy.ts renueva la sesión.
        }
      },
    },
  });
}
