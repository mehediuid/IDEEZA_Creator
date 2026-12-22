import type { Metadata } from "next";
import { IcoWithdrawPage } from "@/components/admin/tokens/ico/withdraw-page";

export const metadata: Metadata = { title: "Withdraw Phase Payment Token · IDEEZA Super Admin" };

/** Tokens › ICO › a campaign › Withdraw Phase Payment Token (Figma Super Admin V2 › ICO: 13045:43771, 250:33819). */
export default async function AdminTokensIcoWithdraw({ params }: { params: Promise<{ campaignId: string }> }) {
  const { campaignId } = await params;
  return <IcoWithdrawPage campaignId={decodeURIComponent(campaignId)} />;
}
