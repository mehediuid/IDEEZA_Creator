import type { Metadata } from "next";
import { SubscriptionsPage } from "@/components/admin/finance/income/subscriptions-page";

export const metadata: Metadata = { title: "Subscriptions · IDEEZA Super Admin" };

/** Finance › Income Sources › Subscriptions (Figma Super Admin V2 › "Subscription earning", 7540:133427):
 *  every plan payment, its details (7540:135316), Add Note (7540:136281) and Refund (7540:136673). */
export default function AdminFinanceSubscriptions() {
  return <SubscriptionsPage />;
}
