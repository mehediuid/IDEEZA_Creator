import type { Metadata } from "next";
import { StakePage } from "@/components/admin/tokens/stake/stake-page";

export const metadata: Metadata = { title: "Stake Deploy · IDEEZA Super Admin" };

/** Tokens › Stake (Figma Super Admin V2 › Stake 12969:98184): the stake contracts (Stake Deploy 12969:98185,
 *  its row menu 98712), Create New Stake Contract (99297), Create New Stake Config (100423) and Deposit Reward
 *  (98849). */
export default function AdminTokensStake() {
  return <StakePage />;
}
