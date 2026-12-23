import type { Metadata } from "next";
import { AdminProjectPage } from "@/components/admin/projects/project-page";

export const metadata: Metadata = { title: "Project details · IDEEZA Super Admin" };

/** Users › Projects & Products › one project (Figma Super Admin V2 › Project & product › View details, 5152:950803). */
export default async function AdminProject({ params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await params;
  return <AdminProjectPage projectId={decodeURIComponent(projectId)} />;
}
