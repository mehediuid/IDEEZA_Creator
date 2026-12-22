import type { Metadata } from "next";
import { ProjectsPage } from "@/components/admin/members/projects/projects-page";

export const metadata: Metadata = { title: "Projects · IDEEZA Super Admin" };

/** Members Manage › Projects (Figma Super Admin V2 › Members Manage › Projects, 1570:32671): the list
 *  1570:35038 (blank 1570:32672) and the Create Project drawer with its tasks (1570:32678 … 1570:34865). */
export default function AdminMembersProjects() {
  return <ProjectsPage />;
}
