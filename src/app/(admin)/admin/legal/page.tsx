import type { Metadata } from "next";
import { LegalPage } from "@/components/admin/legal/legal-page";

export const metadata: Metadata = { title: "Legal · IDEEZA Super Admin" };

/** Legal (Figma Super Admin V2 › Legal). */
export default function AdminLegal() {
  return <LegalPage />;
}
