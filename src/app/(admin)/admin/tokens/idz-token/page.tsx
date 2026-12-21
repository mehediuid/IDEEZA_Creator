import type { Metadata } from "next";
import { CoinsPage } from "@/components/admin/tokens/coins/coins-page";

export const metadata: Metadata = { title: "$IDZ Token · IDEEZA Super Admin" };

/** Tokens › $IDZ Token (Figma Super Admin V2 › IDEEZ Token, 11322:12401): the coin list (11322:12841, row
 *  menu 11322:12621), Add New IDEEZA Coin (11322:13060 … 11322:13563), the delete confirm (11322:13823) and
 *  the Coin Minting flow (11322:14487: Mint Tokens, Connect a Wallet, the two results). */
export default function AdminIdzToken() {
  return <CoinsPage />;
}
