import type { Metadata } from "next";
import { BlogEditorPage } from "@/components/admin/blog/blog-editor";

export const metadata: Metadata = { title: "Edit Blog · IDEEZA Super Admin" };

/** Blog › Edit Blog (Figma Super Admin V2 › Blog › Draft Blog › Edit and Publish). */
export default async function AdminBlogEdit({ params }: { params: Promise<{ blogId: string }> }) {
  const { blogId } = await params;
  return <BlogEditorPage blogId={decodeURIComponent(blogId)} />;
}
