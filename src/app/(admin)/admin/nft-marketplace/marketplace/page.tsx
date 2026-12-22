import type { Metadata } from "next";
import { MarketplacePage } from "@/components/admin/nft/marketplace-page";

export const metadata: Metadata = { title: "Marketplace · IDEEZA Super Admin" };

/** NFT Marketplace › Marketplace (Figma Super Admin V2 › "NFT Marketplace List", 12511:1821): every listing on
 *  the Marketplace (the list 12511:2385, blank 12511:2665), its filters, the mint tooltips (12511:1822) and
 *  NFT Details for a copy (12760:295803) or a Main NFT (12760:296138). */
export default function AdminNftMarketplace() {
  return <MarketplacePage />;
}
