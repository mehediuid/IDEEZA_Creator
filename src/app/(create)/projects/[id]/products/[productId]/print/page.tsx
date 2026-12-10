// /projects/[id]/products/[productId]/print — our own slicer for the product's 3D Module (owner,
// 2026-12-10). The product is read from this browser's stores inside PrintPage.

import * as React from "react";
import type { Metadata } from "next";
import { PrintPage } from "@/components/print/print-page";

export const metadata: Metadata = { title: "3D print · IDEEZA" };

export default async function ProductPrintPage({ params }: { params: Promise<{ id: string; productId: string }> }) {
  const { id, productId } = await params;
  return <PrintPage id={id} productId={productId} />;
}
