import type { Metadata } from "next";
import { MemberSettings } from "@/components/admin/members/settings/member-settings";

export const metadata: Metadata = { title: "Tracking Individual Member Settings · IDEEZA Super Admin" };

/** Members Manage › Settings › Tracking Individual Member › Settings (Figma 1595:75895): one member's own
 *  tracking settings. */
export default async function AdminMembersTrackingMember({ params }: { params: Promise<{ memberId: string }> }) {
  const { memberId } = await params;
  return <MemberSettings memberId={decodeURIComponent(memberId)} />;
}
