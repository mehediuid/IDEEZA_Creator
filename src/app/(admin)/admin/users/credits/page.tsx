import type { Metadata } from "next";
import { CreditsPage } from "@/components/admin/pricing/credits-page";

export const metadata: Metadata = { title: "AI Credits · IDEEZA Super Admin" };

/** Users › AI Credits (Figma Super Admin V2 › AI Credit System, 13869:99102). */
export default function AdminCredits() {
  return <CreditsPage />;
}
