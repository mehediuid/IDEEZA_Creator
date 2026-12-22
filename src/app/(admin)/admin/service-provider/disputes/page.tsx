import type { Metadata } from "next";
import { DisputesPage } from "@/components/admin/disputes/disputes-page";

export const metadata: Metadata = { title: "Dispute List · IDEEZA Super Admin" };

/** Service Provider › Dispute List (Figma Super Admin V2 › Dispute List, 1821:488438). */
export default function AdminDisputes() {
  return <DisputesPage />;
}
