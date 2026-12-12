import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { authEnabled, supabaseServer } from "./supabase/server";
import { getDataset } from "./data";

export type Role = "admin" | "editor" | "client" | "none";

export interface Viewer {
  email: string | null;
  role: Role;
  isStaff: boolean;
  allowedProfiles: string[] | null;
  authEnabled: boolean;
}

/** Usuario actual + perfiles que puede ver (RLS en Supabase decide). */
export const getViewer = cache(async (): Promise<Viewer> => {
  if (!authEnabled) {
    return { email: null, role: "admin", isStaff: true, allowedProfiles: null, authEnabled: false };
  }
  const sb = (await supabaseServer())!;
  const { data: auth } = await sb.auth.getUser();
  if (!auth.user) redirect("/login");

  const { data: me } = await sb.from("app_users").select("role, client_id").eq("user_id", auth.user.id).maybeSingle();
  const role = (me?.role ?? "none") as Role;
  const isStaff = role === "admin" || role === "editor";
  if (isStaff) return { email: auth.user.email ?? null, role, isStaff, allowedProfiles: null, authEnabled: true };

  // Cliente: RLS solo devuelve los perfiles asignados a su cliente
  const { data: profs } = await sb.from("profiles").select("slug");
  return {
    email: auth.user.email ?? null,
    role,
    isStaff: false,
    allowedProfiles: (profs ?? []).map((p) => p.slug as string),
    authEnabled: true,
  };
});

export async function getScopedData() {
  const viewer = await getViewer();
  return { viewer, data: getDataset({ allowedProfiles: viewer.allowedProfiles }) };
}
