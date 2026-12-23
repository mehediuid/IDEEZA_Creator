import type { Metadata } from "next";
import { ReportPage } from "@/components/admin/finance/income/report-page";

export const metadata: Metadata = { title: "Income Sources · IDEEZA Super Admin" };

/** Finance › Income Sources › Report (Figma Super Admin V2 › "IDEEZA Earning" 7540:130579, section
 *  "Analythics" 7540:131176): what IDEEZA earned, from every source, and every payment behind it. */
export default function AdminFinanceIncomeSources() {
  return <ReportPage />;
}
