import type { Metadata } from "next";
import { PremiumPartsPage } from "@/components/admin/finance/income/parts-page";

export const metadata: Metadata = { title: "Premium Parts · IDEEZA Super Admin" };

/** Finance › Income Sources › Premium Parts (Figma Super Admin V2 › "Premium parts earning", 7540:137507). */
export default function AdminFinancePremiumParts() {
  return <PremiumPartsPage />;
}
