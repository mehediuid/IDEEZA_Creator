import type { Metadata } from "next";
import { EmailPage } from "@/components/admin/email/email-page";

export const metadata: Metadata = { title: "Email · IDEEZA Super Admin" };

/** Email (Figma Super Admin V2 › Email, 1050:139801): IDEEZA Support's mailbox — Inbox, Sent, Draft,
 *  Template, Groups and Trash, a mail open, the composer, templates and groups. Prototype only. */
export default function AdminEmail() {
  return <EmailPage />;
}
