import type { Metadata } from "next";
import { InvestorDocumentsPage } from "@/components/admin/investors/documents-page";

export const metadata: Metadata = { title: "Documents · IDEEZA Super Admin" };

/** Investor › Documents (Figma Super Admin V2 › Investor › Documents, 2188:74209). */
export default function AdminInvestorDocuments() {
  return <InvestorDocumentsPage />;
}
