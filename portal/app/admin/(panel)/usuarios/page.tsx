import { PageTitle } from "@/components/admin/PageTitle";
import { UserManager, type UserRow } from "@/components/admin/UserManager";
import { requirePage } from "@/lib/server/auth";
import { adminDb } from "@/lib/supabase/admin";
import { check } from "@/lib/server/result";
import { userDb } from "@/lib/supabase/server";
export const metadata = { title: "Usuarios" };
export default async function UsersPage() {
  const me = await requirePage("admin");
  const [rows, auth] = await Promise.all([(await userDb()).from("profiles").select("id,full_name,role,position,bio,show_public,active").order("full_name"), adminDb().auth.admin.listUsers({ perPage: 1000 })]);
  const mail = new Map(auth.data.users.map((u) => [u.id, u]));
  return <><PageTitle title="Usuarios" text="Administrador: todo. Editor: revisa, edita, aprueba y publica. Redactor: crea y edita sus propios borradores." /><UserManager me={me.id} items={(check(rows) ?? []).map((r) => ({ ...r, email: mail.get(r.id)?.email ?? "", last: mail.get(r.id)?.last_sign_in_at ?? null })) as UserRow[]} /></>;
}
