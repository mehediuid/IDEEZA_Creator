import type { Metadata } from "next";
import { PrivateSalePage } from "@/components/admin/tokens/private-sale/private-sale-page";

export const metadata: Metadata = { title: "Private Sale · IDEEZA Super Admin" };

/** Tokens › Private Sale (Figma Super Admin V2 › "Private Sale", 186:34709): IDZ sold outside the ICO (the
 *  list 186:34711, its menu 186:34832, loading 250:123604, empty 250:124755), Add New / Edit (186:34953,
 *  6426:308213), Approve Token (186:35413), Details (6426:389953) and Delete (6426:309684). */
export default function AdminTokensPrivateSale() {
  return <PrivateSalePage />;
}
