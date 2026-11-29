// /manufacturing/drafts/[id]/manufacturers — Select Manufacturer, ?ids= keeps the ticks (plan D01–D09).

import type { Metadata } from "next";
import { SelectManufacturerPage } from "@/components/manufacturing/choose/select-page";

export const metadata: Metadata = { title: "Select Manufacturer · Manufacturing · IDEEZA" };

export default async function Route({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <SelectManufacturerPage draftId={id} />;
}
