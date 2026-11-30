// /freelance/payments — Freelance › Payments: every escrow, release and hourly charge (plan D01–D08).

import type { Metadata } from "next";
import { PaymentsPage } from "@/components/freelance/payments/payments-page";

export const metadata: Metadata = { title: "Payments · Freelance · IDEEZA" };

export default function PaymentsRoute() {
  return <PaymentsPage />;
}
