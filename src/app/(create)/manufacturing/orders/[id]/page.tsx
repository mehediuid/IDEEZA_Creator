// /manufacturing/orders/[id] — an order, ?tab=overview|products|progress (plan G04–G15).

import type { Metadata } from "next";
import { OrderPage } from "@/components/manufacturing/orders/order-page";

export const metadata: Metadata = { title: "Order · Manufacturing · IDEEZA" };

export default async function Route({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <OrderPage orderId={id} />;
}
