import { PageTitle } from "@/components/admin/PageTitle";
import { PasswordForm } from "@/components/admin/PasswordForm";
import { requirePage } from "@/lib/server/auth";
export const metadata = { title: "Mi cuenta" };
export default async function Account() { const me = await requirePage(); return <><PageTitle title="Mi cuenta" text={`${me.full_name}, ${me.email}`} /><PasswordForm /></>; }
