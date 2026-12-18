import type { Metadata } from "next";
import { UsersPage } from "@/components/admin/users/users-page";

export const metadata: Metadata = { title: "User Analytics · IDEEZA Super Admin" };

/** Users › User Analytics (Figma Super Admin V2 › Analythics, 1156:8017). Named so, not "Dashboard": the panel has one Dashboard (owner 2026-12-13). */
export default function AdminUsers() {
  return <UsersPage />;
}
