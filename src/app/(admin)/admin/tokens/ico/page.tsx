import type { Metadata } from "next";
import { IcoDeployPage } from "@/components/admin/tokens/ico/ico-list-page";

export const metadata: Metadata = { title: "ICO Deploy · IDEEZA Super Admin" };

/** Tokens › ICO (Figma Super Admin V2 › ICO 102:20815): the ICO Deploy list 59:17070, its loading and blank
 *  frames, the row menus with Manage ICO Contract and Delete Campaign, and Create New Campaign (12851:81169). */
export default function AdminTokensIco() {
  return <IcoDeployPage />;
}
