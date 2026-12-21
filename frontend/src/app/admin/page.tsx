import type { Metadata } from "next";
import { AdminPortal } from "@/features/management/admin-portal";

export const metadata: Metadata = { title: "Administrator portal" };

export default function AdminPage() {
  return <AdminPortal />;
}
