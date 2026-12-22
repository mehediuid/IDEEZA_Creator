import type { Metadata } from "next";
import { AdminSettingsPage } from "@/components/admin/account/settings-page";

export const metadata: Metadata = { title: "Settings · IDEEZA Super Admin" };

/** The Super Admin's own settings (the account menu's Settings). */
export default function AdminSettings() {
  return <AdminSettingsPage />;
}
