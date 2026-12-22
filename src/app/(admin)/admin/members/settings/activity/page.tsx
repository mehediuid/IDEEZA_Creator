import type { Metadata } from "next";
import { ActivitySetting } from "@/components/admin/members/settings/activity-setting";

export const metadata: Metadata = { title: "Activity Setting · IDEEZA Super Admin" };

/** Members Manage › Settings › Activity Setting (Figma 1595:74390 and its menus and Custom dialogs,
 *  1595:74713 … 1595:75414): how the tracker works for the whole organization. */
export default function AdminMembersActivitySetting() {
  return <ActivitySetting />;
}
