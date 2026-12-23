import type { Metadata } from "next";
import { AgreementsPage } from "@/components/admin/members/agreements/agreements-page";

export const metadata: Metadata = { title: "Agreement Management · IDEEZA Super Admin" };

/** Members Manage › Agreement Management (Figma 16743:28407). */
export default function AdminMembersAgreements() {
  return <AgreementsPage />;
}
