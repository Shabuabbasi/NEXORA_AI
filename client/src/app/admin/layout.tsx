import type { Metadata } from "next";
import type { ReactNode } from "react";
import { AdminSessionProvider } from "@/components/admin/AdminSession";

export const metadata: Metadata = {
  title: "Team workspace | NEXORA AI",
  robots: { index: false, follow: false },
};

export default function AdminLayout({ children }: { children: ReactNode }) {
  return <AdminSessionProvider>{children}</AdminSessionProvider>;
}
