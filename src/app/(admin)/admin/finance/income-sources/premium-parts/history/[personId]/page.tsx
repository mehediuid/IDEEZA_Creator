import type { Metadata } from "next";
import { PartsHistoryPage } from "@/components/admin/finance/income/parts-history-page";

export const metadata: Metadata = { title: "Purchase History · Premium Parts · IDEEZA Super Admin" };

/** Finance › Income Sources › Premium Parts › one buyer's Purchase History (Figma Super Admin V2 ›
 *  "Part & Agile Module | History", 7540:139488). */
export default async function AdminFinancePremiumPartsHistory({ params }: { params: Promise<{ personId: string }> }) {
  const { personId } = await params;
  return <PartsHistoryPage personId={decodeURIComponent(personId)} />;
}
