import type { Metadata } from "next";
import { ProfilePage } from "@/components/admin/members/member/profile-page";

export const metadata: Metadata = { title: "Profile Details · IDEEZA Super Admin" };

/** Members Manage › Members › one member's Profile Details (Figma Super Admin V2 › Members, frames 11–12:
 *  15554:130049 "Member profile Profile", 15554:130291 "Member Profile"). */
export default async function AdminMemberProfile({ params }: { params: Promise<{ memberId: string }> }) {
  const { memberId } = await params;
  return <ProfilePage memberId={decodeURIComponent(memberId)} />;
}
