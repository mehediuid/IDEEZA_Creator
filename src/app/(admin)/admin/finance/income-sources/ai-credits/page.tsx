import type { Metadata } from "next";
import { CreditsPage } from "@/components/admin/finance/income/credits-page";

export const metadata: Metadata = { title: "AI Credits · IDEEZA Super Admin" };

/** Finance › Income Sources › AI Credits (Figma Super Admin V2 › IDEEZA Earning › Ai Credits, 13463:92984):
 *  every AI credit purchase, and a purchase's details with the buyer's Purchase History. */
export default function AdminFinanceAiCredits() {
  return <CreditsPage />;
}
