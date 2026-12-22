import type { Metadata } from "next";
import { MemberAppsPage } from "@/components/admin/members/apps/member-apps-page";

export const metadata: Metadata = { title: "Apps & URL · IDEEZA Super Admin" };

/** Members Manage › Apps & URL › one member's day (Figma Super Admin V2 › Apps & URL: 11611:34001, its
 *  calendar 11611:34054). */
export default async function AdminMemberApps({ params }: { params: Promise<{ memberId: string }> }) {
  const { memberId } = await params;
  return <MemberAppsPage memberId={decodeURIComponent(memberId)} />;
}
