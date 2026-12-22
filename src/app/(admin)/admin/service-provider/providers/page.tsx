import type { Metadata } from "next";
import { ServiceProvidersPage } from "@/components/admin/providers/service-providers-page";

export const metadata: Metadata = { title: "Service Providers · IDEEZA Super Admin" };

/** Service Provider › Service Providers (Figma Super Admin V2 › Service Providers, 1068:53344). */
export default function AdminServiceProviders() {
  return <ServiceProvidersPage />;
}
