// /manufacturing/drafts/[id]/request?ids=a,b — Request Quote (plan D11–D20).

import type { Metadata } from "next";
import { RequestQuotePage } from "@/components/manufacturing/choose/request-page";

export const metadata: Metadata = { title: "Request Quote · Manufacturing · IDEEZA" };

export default async function Route({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <RequestQuotePage draftId={id} />;
}
