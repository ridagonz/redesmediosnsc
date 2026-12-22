import { Sidebar } from "@/components/admin/Sidebar";
import { requirePage } from "@/lib/server/auth";
import { userDb } from "@/lib/supabase/server";
export const dynamic = "force-dynamic";
export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const me = await requirePage();
  const db = await userDb();
  const head = { count: "exact" as const, head: true };
  const [review, msgs] = me.role === "redactor" ? [null, null] : await Promise.all([
    db.from("articles").select("id", head).eq("status", "review").is("deleted_at", null), db.from("submissions").select("id", head).eq("status", "nuevo")]);
  return (
    <div className="min-h-dvh bg-humo lg:grid lg:grid-cols-[15rem_minmax(0,1fr)]">
      <Sidebar me={me} counts={{ review: review?.count ?? 0, messages: msgs?.count ?? 0 }} />
      <main id="contenido" className="mx-auto w-full max-w-[84rem] px-4 py-6 lg:px-8">{children}</main>
    </div>
  );
}
