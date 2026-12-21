import type { Metadata } from "next";
import { TeamPage } from "@/components/admin/tokens/team/team-page";

export const metadata: Metadata = { title: "Team & Advisors · IDEEZA Super Admin" };

/** Tokens › Team & Advisors (Figma Super Admin V2 › Team & Advisors 12858:34660): the vestings (12858:34661),
 *  Add New Vesting (35075), Team Vesting Details (35921) with its release (36222, 36679) and Edit Vesting
 *  (36963). ?vesting=<id>, ?add=1 and ?edit=<id> open those dialogs. */
export default function AdminTokensTeamAdvisors() {
  return <TeamPage />;
}
