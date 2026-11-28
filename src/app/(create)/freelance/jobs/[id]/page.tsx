// /freelance/jobs/[id] — one job: its overview, proposals and direct offer (plan B01–B07, E07–E14).

import type { Metadata } from "next";
import { JobPage } from "@/components/freelance/job/job-page";

export const metadata: Metadata = { title: "Job Details · Freelance · IDEEZA" };

export default async function JobRoute({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <JobPage jobId={id} />;
}
