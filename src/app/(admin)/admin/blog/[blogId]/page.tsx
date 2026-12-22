import type { Metadata } from "next";
import { BlogDetailsPage } from "@/components/admin/blog/blog-details";

export const metadata: Metadata = { title: "Blog Details · IDEEZA Super Admin" };

/** Blog › one blog (Figma Super Admin V2 › Blog › Blog Details). */
export default async function AdminBlogDetails({ params }: { params: Promise<{ blogId: string }> }) {
  const { blogId } = await params;
  return <BlogDetailsPage blogId={decodeURIComponent(blogId)} />;
}
