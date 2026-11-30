// /freelance/jobs/[id]/edit — Post a Job with the job filled in: Edit Job (A26), or a Draft opened
// on Review (`?step=review`, X8).

import type { Metadata } from "next";
import { PostJobPage } from "@/components/freelance/jobs/post-job-page";

export const metadata: Metadata = { title: "Edit Job · Freelance · IDEEZA" };

export default async function EditJobRoute({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <PostJobPage jobId={id} />;
}
