import type { Metadata } from "next";
import { AdminOrderPage } from "@/components/admin/orders/order-page";

export const metadata: Metadata = { title: "Order details · IDEEZA Super Admin" };

/** Users › Orders › one order (Figma Super Admin V2 › Orders | Order details, 1248:24523). */
export default async function AdminOrder({ params }: { params: Promise<{ orderId: string }> }) {
  const { orderId } = await params;
  return <AdminOrderPage orderId={decodeURIComponent(orderId)} />;
}
