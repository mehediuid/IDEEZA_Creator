import type { Metadata } from "next";
import { WithdrawPage } from "@/components/admin/finance/withdraw/withdraw-page";

export const metadata: Metadata = { title: "Withdraw Request · IDEEZA Super Admin" };

/** Finance › Withdraw Request (Figma Super Admin V2 › "Withdraw Request", 15521:114282): every withdrawal a
 *  creator asked for (the list 15521:114289, empty 15521:114283), Payment Details (15521:114449, its status
 *  15521:114676, masked 15927:604974) and the "Payment Details" download (15521:114904). */
export default function AdminFinanceWithdrawRequests() {
  return <WithdrawPage />;
}
