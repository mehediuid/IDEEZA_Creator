// /manufacturing/drafts/[id]/pcb/[partId] — PCB Details, a board's specification (plan B08–B33).

import type { Metadata } from "next";
import { PcbSpecPage } from "@/components/manufacturing/pcb/pcb-spec-page";

export const metadata: Metadata = { title: "PCB Details · Manufacturing · IDEEZA" };

export default async function Route({ params }: { params: Promise<{ id: string; partId: string }> }) {
  const { id, partId } = await params;
  return <PcbSpecPage draftId={id} partId={partId} />;
}
