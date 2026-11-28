// /freelance/jobs/new — Post a Job in 4 steps (plan A04–A21).

import type { Metadata } from "next";
import { PostJobPage } from "@/components/freelance/jobs/post-job-page";

export const metadata: Metadata = { title: "Post a Job · Freelance · IDEEZA" };

export default function NewJobRoute() {
  return <PostJobPage />;
}
