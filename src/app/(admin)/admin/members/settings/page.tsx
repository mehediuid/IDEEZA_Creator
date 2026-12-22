import type { Metadata } from "next";
import { SettingsHome } from "@/components/admin/members/settings/settings-home";

export const metadata: Metadata = { title: "Setting · IDEEZA Super Admin" };

/** Members Manage › Settings (Figma Super Admin V2 › Members Manage › Settings, 1595:74376): the two cards,
 *  Activity Setting and Tracking Individual Member. */
export default function AdminMembersSettings() {
  return <SettingsHome />;
}
