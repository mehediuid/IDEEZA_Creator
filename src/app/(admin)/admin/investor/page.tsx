import type { Metadata } from "next";
import { InvestorAnalyticsPage } from "@/components/admin/investors/analytics-page";

export const metadata: Metadata = { title: "Investor Analytics · IDEEZA Super Admin" };

/** Investor › Analytics (Figma Super Admin V2 › Investor › Analythics, 2634:60715). */
export default function AdminInvestorAnalytics() {
  return <InvestorAnalyticsPage />;
}
