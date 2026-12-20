import type { Metadata } from "next";
import { IncrementsPage } from "@/components/admin/finance/payroll/increments-page";

export const metadata: Metadata = { title: "Increment & Promotion · IDEEZA Super Admin" };

/** Finance › Payroll › Incr & Promotion (Figma Super Admin V2 › "Payroll", 6083:129740): every change to
 *  someone's pay or designation (5888:331530), its details (5891:338281…), Add New / Edit for the six types
 *  and Add New Designation (5913:261045…290603), and Delete (5913:287532). */
export default function AdminFinancePayrollIncrements() {
  return <IncrementsPage />;
}
