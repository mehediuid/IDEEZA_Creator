// /manufacturing/checkout/[quoteId] — Secure Checkout, ?volume=n&step=review|shipping|payment (plan F01–F22).

import type { Metadata } from "next";
import { CheckoutPage } from "@/components/manufacturing/checkout/checkout-page";

export const metadata: Metadata = { title: "Secure Checkout · Manufacturing · IDEEZA" };

export default async function Route({ params }: { params: Promise<{ quoteId: string }> }) {
  const { quoteId } = await params;
  return <CheckoutPage quoteId={quoteId} />;
}
