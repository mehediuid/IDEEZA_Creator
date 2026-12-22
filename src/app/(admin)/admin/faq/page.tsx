import type { Metadata } from "next";
import { FaqPage } from "@/components/admin/faq/faq-page";

export const metadata: Metadata = { title: "FAQ · IDEEZA Super Admin" };

/** FAQ (Figma Super Admin V2 › FAQ, 17488:223561): the questions creators read in Help. */
export default function AdminFaq() {
  return <FaqPage />;
}
