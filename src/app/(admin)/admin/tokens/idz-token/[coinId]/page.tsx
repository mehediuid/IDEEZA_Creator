import type { Metadata } from "next";
import { CoinPage } from "@/components/admin/tokens/coins/coin-page";

export const metadata: Metadata = { title: "Token Details · IDEEZA Super Admin" };

/** Tokens › $IDZ Token › one coin (Figma Super Admin V2 › IDEEZ Token › "View details > Coin Minter History",
 *  11322:14044, and its Date range filter 11322:14339 · 12917:52776 · 12917:55074). */
export default async function AdminIdzCoin({ params }: { params: Promise<{ coinId: string }> }) {
  const { coinId } = await params;
  return <CoinPage coinId={decodeURIComponent(coinId)} />;
}
