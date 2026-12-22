import type { Metadata } from "next";
import { PayersPage } from "@/components/admin/finance/payers/payers-page";

export const metadata: Metadata = { title: "Payers & Payees · IDEEZA Super Admin" };

/** Finance › Payers & Payees (Figma Super Admin V2 › Payers & Payees — Redesign (Spec v1), 16219:38249:
 *  the list, Add / Edit Counterparty, Payer and Payee Transaction). */
export default function AdminFinancePayersAndPayees() {
  return <PayersPage />;
}
