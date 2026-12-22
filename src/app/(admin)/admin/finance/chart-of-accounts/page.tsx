import type { Metadata } from "next";
import { ChartOfAccountsPage } from "@/components/admin/finance/accounts/accounts-page";

export const metadata: Metadata = { title: "Chart of Accounts · IDEEZA Super Admin" };

/** Finance › Chart of Accounts (Figma Super Admin V2 › Chart of Accounts, 11432:30605). */
export default function AdminFinanceChartOfAccounts() {
  return <ChartOfAccountsPage />;
}
