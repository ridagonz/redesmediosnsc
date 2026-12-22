import type { Metadata } from "next";
import { Toaster } from "@/components/admin/ui";
export const metadata: Metadata = { title: { default: "Panel", template: "%s | Panel NSC" }, robots: { index: false, follow: false } };
export default function AdminLayout({ children }: { children: React.ReactNode }) { return <Toaster>{children}</Toaster>; }
