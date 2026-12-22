import type { Metadata } from "next";
import { PayslipsPage } from "@/components/admin/finance/payroll/payslips-page";

export const metadata: Metadata = { title: "Payroll · IDEEZA Super Admin" };

/** Finance › Payroll › Payroll (Figma Super Admin V2 › "Payroll", 6083:129740, the top row): a month's
 *  payslips (Genareted Paylist 5827:41882), their filters and download, Payroll Details (5870:102113,
 *  5905:159925), Edit Payroll (5872:275440 … 15919:2), Add New Bank Account (5872:285791) and Delete
 *  Payslip? (5872:289057). */
export default function AdminFinancePayroll() {
  return <PayslipsPage />;
}
