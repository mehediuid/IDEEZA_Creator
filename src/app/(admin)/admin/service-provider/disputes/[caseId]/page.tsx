import type { Metadata } from "next";
import { AdminDisputePage } from "@/components/admin/disputes/dispute-page";

export const metadata: Metadata = { title: "Dispute details · IDEEZA Super Admin" };

/** Service Provider › Dispute List › one case (Figma Super Admin V2 › Dispute | Dispute details, 1821:488689). */
export default async function AdminDispute({ params }: { params: Promise<{ caseId: string }> }) {
  const { caseId } = await params;
  return <AdminDisputePage caseId={decodeURIComponent(caseId)} />;
}
