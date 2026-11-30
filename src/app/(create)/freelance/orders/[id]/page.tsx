// /freelance/orders/[id] — one order: Fixed or Milestone steps, or the Hourly work diary
// (plan C05–C28).

import type { Metadata } from "next";
import { OrderPage } from "@/components/freelance/orders/order-page";

export const metadata: Metadata = { title: "Order · Freelance · IDEEZA" };

export default async function OrderRoute({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <OrderPage orderId={id} />;
}
