// /freelance/orders — Freelance › Orders (plan C01–C04).

import type { Metadata } from "next";
import { OrdersPage } from "@/components/freelance/orders/orders-page";

export const metadata: Metadata = { title: "Orders · Freelance · IDEEZA" };

export default function OrdersRoute() {
  return <OrdersPage />;
}
