import type { Metadata } from "next";
import { CalendarPage } from "@/components/admin/members/member/calendar-page";

export const metadata: Metadata = { title: "Activity Calendar View · IDEEZA Super Admin" };

/** Members Manage › Members › Profile › Activity Calendar View (Figma Super Admin V2 › Members, frame 13:
 *  15554:128163 "Member Profile | Activity Calender view"). */
export default async function AdminMemberCalendar({ params }: { params: Promise<{ memberId: string }> }) {
  const { memberId } = await params;
  return <CalendarPage memberId={decodeURIComponent(memberId)} />;
}
