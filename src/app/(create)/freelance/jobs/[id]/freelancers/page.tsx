// /freelance/jobs/[id]/freelancers — Browse Freelancers for a job: Message or Hire (Send Offer)
// (plan B14, B15, E01–E06).

import type { Metadata } from "next";
import { BrowseFreelancersPage } from "@/components/freelance/job/browse-page";

export const metadata: Metadata = { title: "Browse Freelancers · Freelance · IDEEZA" };

export default async function BrowseRoute({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <BrowseFreelancersPage jobId={id} />;
}
