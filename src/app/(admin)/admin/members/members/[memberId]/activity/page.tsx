import type { Metadata } from "next";
import { ActivityPage } from "@/components/admin/members/activity/activity-page";

export const metadata: Metadata = { title: "Activity Details · IDEEZA Super Admin" };

/** Members Manage › Members › Profile › Activity Details (Figma Super Admin V2 › Members, frames 14–19:
 *  Screen Tracker 15554:127611, Time Sheet 15554:127700 / 15554:127835, App & URL 15554:127946, Task List
 *  15554:128021, Activity 15554:128083). */
export default async function AdminMemberActivity({ params }: { params: Promise<{ memberId: string }> }) {
  const { memberId } = await params;
  return <ActivityPage memberId={decodeURIComponent(memberId)} />;
}
