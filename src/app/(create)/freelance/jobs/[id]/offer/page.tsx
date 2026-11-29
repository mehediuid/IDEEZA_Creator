// /freelance/jobs/[id]/offer — the payment page for an accepted direct offer (plan E15–E18, D2).

import type { Metadata } from "next";
import { HirePaymentPage } from "@/components/freelance/pay/hire-payment-page";

export const metadata: Metadata = { title: "Payment method · Freelance · IDEEZA" };

export default async function OfferPayRoute({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <HirePaymentPage jobId={id} />;
}
