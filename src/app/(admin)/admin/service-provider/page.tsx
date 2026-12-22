import type { Metadata } from "next";
import { ProvidersAnalyticsPage } from "@/components/admin/providers/analytics-page";

export const metadata: Metadata = { title: "Service Provider Analytics · IDEEZA Super Admin" };

/** Service Provider › Analytics (Figma Super Admin V2 › Service Provider › Analythics, 396:69746). */
export default function AdminServiceProvider() {
  return <ProvidersAnalyticsPage />;
}
