import type { Metadata } from "next";
import { NewsEditorPage } from "@/components/admin/news/news-editor";

export const metadata: Metadata = { title: "New update · IDEEZA Super Admin" };

/** Investor › News & Update › New update (Figma Super Admin V2 › News & Update › Create New Blog). */
export default function AdminInvestorNewsNew() {
  return <NewsEditorPage postId={null} />;
}
