import type { Metadata } from "next";
import { GroupsPage } from "@/components/admin/finance/payroll/groups-page";

export const metadata: Metadata = { title: "Salary Groups Settings · IDEEZA Super Admin" };

/** Finance › Payroll › Employee Salaries › Salary Groups Settings (Figma Super Admin V2 › Payroll,
 *  6083:129740, 6249:236351): every salary group, Add Salary Group, Edit Salary Group (6249:239844) and
 *  Delete this Group? (6282:124672). */
export default function AdminFinancePayrollSalaryGroups() {
  return <GroupsPage />;
}
