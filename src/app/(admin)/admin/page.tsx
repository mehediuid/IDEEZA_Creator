import type { Metadata } from "next";
import { DashboardPage } from "@/components/admin/dashboard/dashboard-page";

export const metadata: Metadata = { title: "Dashboard · IDEEZA Super Admin" };

export default function AdminDashboard() {
  return <DashboardPage />;
}
