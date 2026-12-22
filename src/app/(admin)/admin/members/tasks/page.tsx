import type { Metadata } from "next";
import { TasksPage } from "@/components/admin/members/tasks/tasks-page";

export const metadata: Metadata = { title: "Tasks · IDEEZA Super Admin" };

/** Members Manage › Tasks (Figma Super Admin V2 › Members Manage › Tasks, 12988:41604): the list 12988:42707,
 *  quick create 12988:42312, the Create / Edit drawers 12988:41673 … 12988:43746 and Task Details
 *  (?task=, 12988:43570 … 12988:43364). */
export default function AdminMembersTasks() {
  return <TasksPage />;
}
