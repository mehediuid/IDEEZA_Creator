// /manufacturing/quotes/[draftId] — a project's Quotes, ?tab=all|requests|accepted|activity (plan E01–E17).

import type { Metadata } from "next";
import { QuotesPage } from "@/components/manufacturing/quotes/quotes-page";

export const metadata: Metadata = { title: "Quotes · Manufacturing · IDEEZA" };

export default async function Route({ params }: { params: Promise<{ draftId: string }> }) {
  const { draftId } = await params;
  return <QuotesPage draftId={draftId} />;
}
