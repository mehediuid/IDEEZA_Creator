import type { Metadata } from "next";
import { IcoReferPage } from "@/components/admin/tokens/ico-refer/ico-refer-page";

export const metadata: Metadata = { title: "ICO Refer List · IDEEZA Super Admin" };

/** Tokens › ICO Refer (Figma Super Admin V2 › ICO Refer 2417:35484): the list 2390:145015, its row menu and its
 *  five filter lists. */
export default function AdminTokensIcoRefer() {
  return <IcoReferPage />;
}
