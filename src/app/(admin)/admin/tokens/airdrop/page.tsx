import type { Metadata } from "next";
import { AirdropPage } from "@/components/admin/tokens/airdrop/airdrop-page";

export const metadata: Metadata = { title: "Airdrop · IDEEZA Super Admin" };

/** Tokens › Airdrop (Figma Super Admin V2 › "Airdrop", 207:35653): one row a person (the list 186:58986,
 *  loading 250:110701, empty 1457:90267), their airdrops (196:79851), Send Airdrops to System User and Out
 *  Side User (196:82764 … 207:34289) and Deposit to Contract (12864:20469). */
export default function AdminTokensAirdrop() {
  return <AirdropPage />;
}
