import type { Metadata } from "next";
import { RequirementPage } from "@/components/admin/members/agreements/requirement-page";

export const metadata: Metadata = { title: "Requirement details · IDEEZA Super Admin" };

/** Members Manage › Agreement Management › one requirement (Figma 16743:28407, frames 20–26). */
export default async function AdminMembersRequirement({ params }: { params: Promise<{ requirementId: string }> }) {
  const { requirementId } = await params;
  return <RequirementPage requirementId={decodeURIComponent(requirementId)} />;
}
