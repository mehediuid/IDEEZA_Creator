import type { Metadata } from "next";
import { OrdersPage } from "@/components/admin/orders/orders-page";

export const metadata: Metadata = { title: "Orders · IDEEZA Super Admin" };

/** Users › Orders (Figma Super Admin V2 › Orders, 1248:21445). */
export default function AdminOrders() {
  return <OrdersPage />;
}
