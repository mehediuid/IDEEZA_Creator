import type { Metadata } from "next";
import { ContactsPage } from "@/components/admin/investors/contacts-page";

export const metadata: Metadata = { title: "Contact list · IDEEZA Super Admin" };

/** Investor › Contact (Figma Super Admin V2 › Updated Contact, 14618:48630). */
export default function AdminInvestorContact() {
  return <ContactsPage />;
}
