import type { Metadata } from "next";
import { ProvidersIncomePage } from "@/components/admin/finance/income/providers-page";

export const metadata: Metadata = { title: "Service Providers · IDEEZA Super Admin" };

/** Finance › Income Sources › Service Providers (Figma Super Admin V2 › "Service porvider Earning",
 *  7540:141057; Transaction Details 7540:142470). */
export default function AdminIncomeServiceProviders() {
  return <ProvidersIncomePage />;
}
