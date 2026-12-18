import type { Metadata } from "next";
import { CapabilitiesPage } from "@/components/admin/capabilities/capabilities-page";

export const metadata: Metadata = { title: "Manufacturer Capabilities · IDEEZA Super Admin" };

/** Service Provider › Capabilities (Figma Super Admin V2 › Manufectuere capability Management, 15188:25571). */
export default function AdminServiceProviderCapabilities() {
  return <CapabilitiesPage />;
}
