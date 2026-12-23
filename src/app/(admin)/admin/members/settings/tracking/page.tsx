import type { Metadata } from "next";
import { TrackingList } from "@/components/admin/members/settings/tracking-list";

export const metadata: Metadata = { title: "Tracking Individual Member · IDEEZA Super Admin" };

/** Members Manage › Settings › Tracking Individual Member (Figma 1595:75597): each member's tracking switch
 *  and their menu (Activate / Deactivate Employee, Settings, Delete Employee). */
export default function AdminMembersTracking() {
  return <TrackingList />;
}
