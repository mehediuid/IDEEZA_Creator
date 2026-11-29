// /manufacturing/drafts/[id]/compare?ids=a,b — Compare manufacturers (plan D10).

import type { Metadata } from "next";
import { ComparePage } from "@/components/manufacturing/choose/compare-page";

export const metadata: Metadata = { title: "Compare manufacturers · Manufacturing · IDEEZA" };

export default async function Route({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ComparePage draftId={id} />;
}
