import type { Metadata } from "next";
import { ProviderHistoryPage } from "@/components/admin/finance/income/provider-history-page";

export const metadata: Metadata = { title: "Freelancer history · IDEEZA Super Admin" };

/** Finance › Income Sources › Service Providers › one freelancer's orders (Figma Super Admin V2 ›
 *  "Service provider History", 7540:142871). */
export default async function AdminIncomeProviderHistory({ params }: { params: Promise<{ providerId: string }> }) {
  const { providerId } = await params;
  return <ProviderHistoryPage providerId={decodeURIComponent(providerId)} />;
}
