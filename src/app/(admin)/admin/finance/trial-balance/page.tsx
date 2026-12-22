import type { Metadata } from "next";
import { TrialBalancePage } from "@/components/admin/finance/statements/trial-balance-page";

export const metadata: Metadata = { title: "Trial Balance · IDEEZA Super Admin" };

/** Finance › Trial Balance (Figma Super Admin V2 › Trial Balance, 11517:671664; dev note 16309:21918). */
export default function AdminFinanceTrialBalance() {
  return <TrialBalancePage />;
}
