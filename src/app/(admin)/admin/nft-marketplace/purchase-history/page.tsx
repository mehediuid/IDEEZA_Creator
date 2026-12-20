import type { Metadata } from "next";
import { PurchaseHistoryPage } from "@/components/admin/nft/purchase-history-page";

export const metadata: Metadata = { title: "Purchase History · IDEEZA Super Admin" };

/** NFT Marketplace › Purchase History (Figma Super Admin V2 › "NFT Purchase History", 12511:29520): every NFT
 *  bought on the Marketplace (the list 12511:29521, blank 12511:29689), its filters, the download
 *  (12511:30370), the row's ⋮ (12511:30539) and NFT Details (12511:30708). */
export default function AdminNftPurchaseHistory() {
  return <PurchaseHistoryPage />;
}
