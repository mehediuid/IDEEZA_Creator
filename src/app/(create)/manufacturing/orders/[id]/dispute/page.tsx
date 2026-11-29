// /manufacturing/orders/[id]/dispute — the Dispute Center (plan H05, H06).

import type { Metadata } from "next";
import { DisputePage } from "@/components/manufacturing/orders/dispute-page";

export const metadata: Metadata = { title: "Dispute Center · Manufacturing · IDEEZA" };

export default async function Route({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <DisputePage orderId={id} />;
}
