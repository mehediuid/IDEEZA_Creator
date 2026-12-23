import type { Metadata } from "next";
import { AdminProfilePage } from "@/components/admin/account/profile-page";

export const metadata: Metadata = { title: "Profile · IDEEZA Super Admin" };

/** The Super Admin's own profile (the account menu's View Profile). */
export default function AdminProfile() {
  return <AdminProfilePage />;
}
