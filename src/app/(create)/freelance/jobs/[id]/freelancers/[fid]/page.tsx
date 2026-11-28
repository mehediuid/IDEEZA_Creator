// /freelance/jobs/[id]/freelancers/[fid] — a freelancer's profile as a client sees it: the
// Freelancer Panel's own public profile, with Message and Hire for this job (plan
// SvLA8d9dXxoBGBi3gGNPuS).

import type { Metadata } from "next";
import { FreelancerProfilePage } from "@/components/freelance/profile/profile-page";

export const metadata: Metadata = { title: "Freelancer profile · Freelance · IDEEZA" };

export default async function FreelancerProfileRoute({ params }: { params: Promise<{ id: string; fid: string }> }) {
  const { id, fid } = await params;
  return <FreelancerProfilePage jobId={id} freelancerId={fid} />;
}
