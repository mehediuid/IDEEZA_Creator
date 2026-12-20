import type { Metadata } from "next";
import { CampaignsPage } from "@/components/admin/presell/campaigns-page";

export const metadata: Metadata = { title: "Presell Campaigns · IDEEZA Super Admin" };

/** Products › Campaign (Figma Super Admin V2 › "Presell campagin", 12873:224691): the list 12873:224692, its
 *  loading and blank frames, the ⋮ menus per status, Reveal's success, and Create Presell Campaign. */
export default function AdminProductsCampaign() {
  return <CampaignsPage />;
}
