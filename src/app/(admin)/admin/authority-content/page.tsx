import type { Metadata } from "next";
import { AuthorityPage } from "@/components/admin/authority/authority-page";

export const metadata: Metadata = { title: "Authority Content · IDEEZA Super Admin" };

/** Authority Content (Figma Super Admin V2 › Authority Content, 2482:64091). */
export default function AdminAuthorityContent() {
  return <AuthorityPage />;
}
