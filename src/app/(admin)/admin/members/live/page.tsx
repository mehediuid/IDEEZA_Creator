import type { Metadata } from "next";
import { LivePage } from "@/components/admin/members/live/live-page";

export const metadata: Metadata = { title: "Live Activity · IDEEZA Super Admin" };

/** Members Manage › Live Activity (Figma Super Admin V2 › Live Activity 11611:5515, the list 11611:5516). */
export default function AdminMembersLive() {
  return <LivePage />;
}
