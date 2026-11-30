// /manufacturing/drafts/[id] — Manufacturing Details of a draft (plan B01–B07).

import type { Metadata } from "next";
import { DraftDetailsPage } from "@/components/manufacturing/details/details-page";

export const metadata: Metadata = { title: "Manufacturing Details · IDEEZA" };

export default async function Route({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <DraftDetailsPage draftId={id} />;
}
