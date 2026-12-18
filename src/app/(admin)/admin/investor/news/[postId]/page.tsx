import type { Metadata } from "next";
import { NewsPostPage } from "@/components/admin/news/news-post";

export const metadata: Metadata = { title: "Update details · IDEEZA Super Admin" };

/** Investor › News & Update › one update (Figma Super Admin V2 › News & Update › Blog Details). */
export default async function AdminInvestorNewsPost({ params }: { params: Promise<{ postId: string }> }) {
  const { postId } = await params;
  return <NewsPostPage postId={decodeURIComponent(postId)} />;
}
