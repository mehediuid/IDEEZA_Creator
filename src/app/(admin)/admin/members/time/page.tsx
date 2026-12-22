import type { Metadata } from "next";
import { TimePage } from "@/components/admin/members/time/time-page";

export const metadata: Metadata = { title: "Time & Activity · IDEEZA Super Admin" };

/** Members Manage › Time & Activity (Figma Super Admin V2 › Members Manage › "Time & Activity", 11611:19731):
 *  everyone's tracked days (the list 11611:19732, its period menu 11611:20569, Date Range 11611:20893, a picked
 *  day 11611:21207, Sort By 11611:21316 and Active Time 11611:21630) and one member's view (11611:20058, the
 *  profile hover 11611:20308). */
export default function AdminMembersTime() {
  return <TimePage />;
}
