import type { Metadata } from "next";
import { ProjectPage } from "@/components/admin/members/projects/project-page";

export const metadata: Metadata = { title: "Project Details · IDEEZA Super Admin" };

/** Members Manage › Projects › Project Details (Figma 1570:35235; reached from a team, 6725:31320). */
export default async function AdminMembersProject({ params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await params;
  return <ProjectPage projectId={decodeURIComponent(projectId)} />;
}
