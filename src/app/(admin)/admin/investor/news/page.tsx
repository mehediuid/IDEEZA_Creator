import type { Metadata } from "next";
import { NewsPage } from "@/components/admin/news/news-page";

export const metadata: Metadata = { title: "News & Update · IDEEZA Super Admin" };

/** Investor › News & Update (Figma Super Admin V2 › News & Update). */
export default function AdminInvestorNews() {
  return <NewsPage />;
}
