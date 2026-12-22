import type { Metadata } from "next";
import { FinanceAnalyticsPage } from "@/components/admin/finance/analytics-page";

export const metadata: Metadata = { title: "Finance Analytics · IDEEZA Super Admin" };

/** Finance › Analytics (Figma Super Admin V2 › Finance Analytics — States (Finance Spec), 16420:24636). */
export default function AdminFinanceAnalytics() {
  return <FinanceAnalyticsPage />;
}
