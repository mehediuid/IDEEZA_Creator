import type { Metadata } from "next";
import { AdminProductPage } from "@/components/admin/projects/project-page";

export const metadata: Metadata = { title: "Product details · IDEEZA Super Admin" };

/** Users › Projects & Products › one product (Figma Super Admin V2 › Project & product › Product Details, 5152:951862). */
export default async function AdminProduct({ params }: { params: Promise<{ projectId: string; productId: string }> }) {
  const { projectId, productId } = await params;
  return <AdminProductPage projectId={decodeURIComponent(projectId)} productId={decodeURIComponent(productId)} />;
}
