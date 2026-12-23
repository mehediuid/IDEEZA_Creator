import type { Metadata } from "next";
import { NetworkPage } from "@/components/admin/chain/network-page";

export const metadata: Metadata = { title: "Blockchain Network details · IDEEZA Super Admin" };

/** Blockchain Network › one network (Figma Super Admin V2 › "Block chain Network( View details)", 2332:23340,
 *  and its IDEEZA Token Details popup, 2365:55021). */
export default async function AdminBlockchainNetwork({ params }: { params: Promise<{ networkId: string }> }) {
  const { networkId } = await params;
  return <NetworkPage networkId={decodeURIComponent(networkId)} />;
}
