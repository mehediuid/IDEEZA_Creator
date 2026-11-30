// /freelance/orders/[id]/details — Order Details (plan C17, C29–C32).

import type { Metadata } from "next";
import { OrderDetailsPage } from "@/components/freelance/orders/order-details-page";

export const metadata: Metadata = { title: "Order Details · Freelance · IDEEZA" };

export default async function OrderDetailsRoute({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <OrderDetailsPage orderId={id} />;
}
