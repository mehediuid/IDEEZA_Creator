import type { Metadata } from "next";
import { AnalyticsPage } from "@/components/admin/members/analytics/analytics-page";

export const metadata: Metadata = { title: "Analytics · IDEEZA Super Admin" };

/** Members Manage › Analytics (Figma Super Admin V2 › Members Manage › "Analytics", 1763:71347): the staff's
 *  tracked time, tasks and people for one period (1763:71348), its tooltips (1763:72817, 73291, 73764) and the
 *  period menu and calendar (1763:71815, 1763:72283). */
export default function AdminMembersAnalytics() {
  return <AnalyticsPage />;
}
