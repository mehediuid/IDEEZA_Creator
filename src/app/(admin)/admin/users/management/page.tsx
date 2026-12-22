import type { Metadata } from "next";
import { UserManagementPage } from "@/components/admin/users/management-page";

export const metadata: Metadata = { title: "User Management · IDEEZA Super Admin" };

/** Users › User Management (Figma Super Admin V2 › User Management flow, 1003:17582). */
export default function AdminUserManagement() {
  return <UserManagementPage />;
}
