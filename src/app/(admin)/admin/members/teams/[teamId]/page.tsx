import type { Metadata } from "next";
import { TeamPage } from "@/components/admin/members/teams/team-page";

export const metadata: Metadata = { title: "Team Details · IDEEZA Super Admin" };

/** Members Manage › Teams › Team Details (Figma 1504:33298, 6724:11680, 1509:15853, 1512:49925). */
export default async function AdminMembersTeam({ params }: { params: Promise<{ teamId: string }> }) {
  const { teamId } = await params;
  return <TeamPage teamId={decodeURIComponent(teamId)} />;
}
