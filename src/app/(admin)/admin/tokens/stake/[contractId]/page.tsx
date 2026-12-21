import type { Metadata } from "next";
import { ContractPage } from "@/components/admin/tokens/stake/contract-page";

export const metadata: Metadata = { title: "Stake Details · IDEEZA Super Admin" };

/** Tokens › Stake › one contract (Figma Super Admin V2 › Stake Details 12969:100592, its Staking History tab
 *  101393). */
export default async function AdminTokensStakeDetails({ params }: { params: Promise<{ contractId: string }> }) {
  const { contractId } = await params;
  return <ContractPage contractId={decodeURIComponent(contractId)} />;
}
