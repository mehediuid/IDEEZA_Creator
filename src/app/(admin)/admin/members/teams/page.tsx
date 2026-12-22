import type { Metadata } from "next";
import { TeamsPage } from "@/components/admin/members/teams/teams-page";

export const metadata: Metadata = { title: "Teams · IDEEZA Super Admin" };

/** Members Manage › Teams (Figma Super Admin V2 › Members Manage › Teams, 1512:51179): the list 1485:58617
 *  (blank 1491:61562, row menu 1503:24854) and Create New Team / Edit Team (1504:25871 … 6723:10832). */
export default function AdminMembersTeams() {
  return <TeamsPage />;
}
