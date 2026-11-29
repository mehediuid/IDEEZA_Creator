// /freelance — Freelance › Job Posts (plan A22–A27, E19): your jobs, their state and proposals.

import type { Metadata } from "next";
import { JobPostsPage } from "@/components/freelance/jobs/job-posts-page";

export const metadata: Metadata = { title: "Freelance · IDEEZA" };

export default function FreelanceRoute() {
  return <JobPostsPage />;
}
