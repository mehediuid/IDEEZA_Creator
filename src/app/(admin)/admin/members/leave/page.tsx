import type { Metadata } from "next";
import { LeavePage } from "@/components/admin/members/leave/leave-page";

export const metadata: Metadata = { title: "Leave Request · IDEEZA Super Admin" };

/** Members Manage › Leave Request (Figma Super Admin V2 › Members Manage › Leave, 1542:573471): every leave
 *  request with its filters and row menus, Leave Request Details, and the Reject / Delete confirms. */
export default function AdminMembersLeave() {
  return <LeavePage />;
}
