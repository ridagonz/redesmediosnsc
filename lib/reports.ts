import "server-only";
import { supabaseServer } from "./supabase/server";

export interface Report {
  id: string | null;
  month: string; // YYYY-MM
  profile_id: string | null;
  what_was_done: string;
  strategy: string;
  findings: string;
  next_steps: string;
  status: "draft" | "published";
  updated_at?: string | null;
}

export async function profileIdBySlug(slug: string | null) {
  if (!slug) return null;
  const sb = await supabaseServer();
  if (!sb) return null;
  const { data } = await sb.from("profiles").select("id").eq("slug", slug).maybeSingle();
  return (data?.id as string) ?? null;
}

export async function getReport(month: string, slug: string | null): Promise<Report | null> {
  const sb = await supabaseServer();
  if (!sb) return null;
  const profileId = await profileIdBySlug(slug);
  if (slug && !profileId) return null;
  let q = sb.from("monthly_reports").select("*").eq("month", `${month}-01`);
  q = profileId ? q.eq("profile_id", profileId) : q.is("profile_id", null);
  const { data } = await q.maybeSingle();
  if (!data) return { id: null, month, profile_id: profileId, what_was_done: "", strategy: "", findings: "", next_steps: "", status: "draft" };
  return { ...(data as Report), month };
}
