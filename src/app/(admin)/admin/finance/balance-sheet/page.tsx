import type { Metadata } from "next";
import { BalanceSheetPage } from "@/components/admin/finance/statements/balance-sheet-page";

export const metadata: Metadata = { title: "Balance Sheet · IDEEZA Super Admin" };

/** Finance › Balance Sheet (Figma Super Admin V2 › Balance Sheet — Redesign (all states), 16149:437185). */
export default function AdminFinanceBalanceSheet() {
  return <BalanceSheetPage />;
}
