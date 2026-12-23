import type { Metadata } from "next";
import { SalariesPage } from "@/components/admin/finance/payroll/salaries-page";

export const metadata: Metadata = { title: "Employee Salaries · IDEEZA Super Admin" };

/** Finance › Payroll › Employee Salaries (Figma Super Admin V2 › Payroll, 6083:129740: "Payroll --> Employee
 *  Salaries", 5913:292062): what each person is paid now, and Edit Salary Details (6061:98076). */
export default function AdminFinancePayrollSalaries() {
  return <SalariesPage />;
}
