import type { Metadata } from "next";
import { PlansPage } from "@/components/admin/pricing/plans-page";

export const metadata: Metadata = { title: "Plan & Pricing · IDEEZA Super Admin" };

/** Users › Plan & Pricing (Figma Super Admin V2 › Pricing Plan, 13544:46037). */
export default function AdminPlans() {
  return <PlansPage />;
}
