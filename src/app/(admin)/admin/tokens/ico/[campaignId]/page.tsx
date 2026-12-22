import type { Metadata } from "next";
import { IcoCampaignPage } from "@/components/admin/tokens/ico/campaign-page";

export const metadata: Metadata = { title: "Campaign Details · IDEEZA Super Admin" };

/** Tokens › ICO › one campaign (Figma Super Admin V2 › ICO | Campaign Details: Phase 73:25340, Purchase History
 *  80:24678, Referral History 84:18236, Whitelist 87:22516, Deposit Tokens and Withdraw Tokens). */
export default async function AdminTokensIcoCampaign({ params }: { params: Promise<{ campaignId: string }> }) {
  const { campaignId } = await params;
  return <IcoCampaignPage campaignId={decodeURIComponent(campaignId)} />;
}
