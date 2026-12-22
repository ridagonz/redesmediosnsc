import { notFound } from "next/navigation";
import { PageEditor } from "@/components/admin/PageEditor";
import { requirePage } from "@/lib/server/auth";
import { check } from "@/lib/server/result";
import { userDb } from "@/lib/supabase/server";
export const metadata = { title: "Editar página" };
export default async function EditPage({ params }: { params: Promise<{ slug: string }> }) {
  await requirePage("admin");
  const p = check(await (await userDb()).from("pages").select("slug,title,body_html,meta_description").eq("slug", (await params).slug).maybeSingle());
  if (!p) notFound();
  return <PageEditor p={{ ...p, meta_description: p.meta_description ?? "" }} />;
}
