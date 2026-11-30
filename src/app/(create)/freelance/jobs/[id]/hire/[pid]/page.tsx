// /freelance/jobs/[id]/hire/[pid] — the payment page for hiring from a proposal (plan B16–B25, D2).

import type { Metadata } from "next";
import { HirePaymentPage } from "@/components/freelance/pay/hire-payment-page";

export const metadata: Metadata = { title: "Payment method · Freelance · IDEEZA" };

export default async function HireRoute({ params }: { params: Promise<{ id: string; pid: string }> }) {
  const { id, pid } = await params;
  return <HirePaymentPage jobId={id} proposalId={pid} />;
}
