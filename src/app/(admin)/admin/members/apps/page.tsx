import type { Metadata } from "next";
import { AppsPage } from "@/components/admin/members/apps/apps-page";

export const metadata: Metadata = { title: "Apps & URL · IDEEZA Super Admin" };

/** Members Manage › Apps & URL (Figma Super Admin V2 › Apps & URL 11611:34000: the Members List 11611:34174,
 *  its calendar 11611:34396). */
export default function AdminMembersApps() {
  return <AppsPage />;
}
