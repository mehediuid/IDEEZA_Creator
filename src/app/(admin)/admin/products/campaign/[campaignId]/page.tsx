import type { Metadata } from "next";
import { CampaignPage } from "@/components/admin/presell/campaign-page";

export const metadata: Metadata = { title: "Presell Campaign Details · IDEEZA Super Admin" };

/** Products › Campaign › one campaign (Figma Super Admin V2 › Presell Campaigns | Campaign details, 12873:225719
 *  and its Purchase NFT tab, 12873:226561). */
export default async function AdminProductsCampaignDetails({ params }: { params: Promise<{ campaignId: string }> }) {
  const { campaignId } = await params;
  return <CampaignPage campaignId={decodeURIComponent(campaignId)} />;
}
