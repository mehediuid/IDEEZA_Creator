import type { Metadata } from "next";
import { NewsEditorPage } from "@/components/admin/news/news-editor";

export const metadata: Metadata = { title: "Edit update · IDEEZA Super Admin" };

/** Investor › News & Update › Edit update (the Create New Blog editor, on an existing update). */
export default async function AdminInvestorNewsEdit({ params }: { params: Promise<{ postId: string }> }) {
  const { postId } = await params;
  return <NewsEditorPage postId={decodeURIComponent(postId)} />;
}
