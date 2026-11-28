// /freelance/jobs/[id]/proposals/[pid] — one proposal in full (plan B08–B13).

import type { Metadata } from "next";
import { ProposalPage } from "@/components/freelance/job/proposal-page";

export const metadata: Metadata = { title: "Proposal · Freelance · IDEEZA" };

export default async function ProposalRoute({ params }: { params: Promise<{ id: string; pid: string }> }) {
  const { id, pid } = await params;
  return <ProposalPage jobId={id} proposalId={pid} />;
}
