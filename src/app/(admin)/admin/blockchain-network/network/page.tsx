import type { Metadata } from "next";
import { NetworksPage } from "@/components/admin/chain/networks-page";

export const metadata: Metadata = { title: "Blockchain Network · IDEEZA Super Admin" };

/** Blockchain Network › Blockchain Network (Figma Super Admin V2 › "Blockchaine Netowrk", 2373:17826): the
 *  list (813:32456, blank 3051:147909, Status menu 2324:436231, row menu 2332:21819), Create New Blockchain
 *  Network (2324:459881 … 2373:13194) and the delete confirm (2373:16439). */
export default function AdminBlockchainNetworks() {
  return <NetworksPage />;
}
