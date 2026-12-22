import type { Metadata } from "next";
import { JournalPage } from "@/components/admin/finance/journal/journal-page";

export const metadata: Metadata = { title: "Journal · IDEEZA Super Admin" };

/** Finance › Journal (Figma Super Admin V2 › Journal — Redesign, 15980:183630; its entry forms
 *  16007:257406 Journal, 16007:257407 Receive, 16007:257408 Expense). */
export default function AdminFinanceJournal() {
  return <JournalPage />;
}
