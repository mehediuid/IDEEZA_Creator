import type { Metadata } from "next";
import { DocumentsPage } from "@/components/admin/documents/documents-page";

export const metadata: Metadata = { title: "Documents · IDEEZA Super Admin" };

/** Service Provider › Documents (Figma Super Admin V2 › Ducuments, 2065:73222). */
export default function AdminServiceProviderDocuments() {
  return <DocumentsPage />;
}
