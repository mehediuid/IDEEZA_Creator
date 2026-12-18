import type { Metadata } from "next";
import { FeaturesPage } from "@/components/admin/pricing/features-page";

export const metadata: Metadata = { title: "Feature management · IDEEZA Super Admin" };

/** Users › Plan & Pricing › Feature management: what each plan gives. */
export default function AdminPlanFeatures() {
  return <FeaturesPage />;
}
