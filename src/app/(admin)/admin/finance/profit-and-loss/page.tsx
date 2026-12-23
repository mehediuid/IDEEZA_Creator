import type { Metadata } from "next";
import { ProfitAndLossPage } from "@/components/admin/finance/statements/profit-and-loss-page";

export const metadata: Metadata = { title: "Profit & Loss · IDEEZA Super Admin" };

/** Finance › Profit & Loss (Figma Super Admin V2 › Profit & Loss — Updated per Finance Spec, 16071:22252). */
export default function AdminFinanceProfitAndLoss() {
  return <ProfitAndLossPage />;
}
