// /manufacturing/drafts/[id]/3d/[partId] — 3D Details, a 3D part's specification (plan C01–C11).

import type { Metadata } from "next";
import { PrintSpecPage } from "@/components/manufacturing/print/print-spec-page";

export const metadata: Metadata = { title: "3D Details · Manufacturing · IDEEZA" };

export default async function Route({ params }: { params: Promise<{ id: string; partId: string }> }) {
  const { id, partId } = await params;
  return <PrintSpecPage draftId={id} partId={partId} />;
}
