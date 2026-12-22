import type { Metadata } from "next";
import { LiveDetailsPage } from "@/components/admin/members/live/live-details";

export const metadata: Metadata = { title: "Live Activity Details · IDEEZA Super Admin" };

/** Members Manage › Live Activity › Details (Figma Super Admin V2 › Live Activity: 11611:5914, card hover
 *  11611:5999, member select 11611:6084). */
export default async function AdminMembersLiveDetails({ params }: { params: Promise<{ memberId: string }> }) {
  const { memberId } = await params;
  return <LiveDetailsPage memberId={decodeURIComponent(memberId)} />;
}
