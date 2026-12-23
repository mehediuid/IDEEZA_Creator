import type { Metadata } from "next";
import { AuthorityViewPage } from "@/components/admin/authority/authority-view";

export const metadata: Metadata = { title: "View · Authority Content · IDEEZA Super Admin" };

/** Authority Content › View (Figma Super Admin V2 › Authority Content, frame 13). */
export default async function AdminAuthorityContentView({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <AuthorityViewPage contentId={decodeURIComponent(id)} />;
}
