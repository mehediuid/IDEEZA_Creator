import type { Metadata } from "next";
import { ProjectsPage } from "@/components/admin/projects/projects-page";

export const metadata: Metadata = { title: "Projects & Products · IDEEZA Super Admin" };

/** Users › Projects & Products (Figma Super Admin V2 › Project & product, 5152:947826). */
export default function AdminProjects() {
  return <ProjectsPage />;
}
