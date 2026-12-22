import type { Metadata } from "next";
import { ReportsPage } from "@/components/admin/reports/reports-page";

export const metadata: Metadata = { title: "Reports · IDEEZA Super Admin" };

/** Users › Reports (Figma Super Admin V2 › Reports, 2531:61454). */
export default function AdminReports() {
  return <ReportsPage />;
}
