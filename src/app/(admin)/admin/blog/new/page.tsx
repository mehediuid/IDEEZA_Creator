import type { Metadata } from "next";
import { BlogEditorPage } from "@/components/admin/blog/blog-editor";

export const metadata: Metadata = { title: "Create New Blog · IDEEZA Super Admin" };

/** Blog › Create New Blog (Figma Super Admin V2 › Blog › Create New Blog). */
export default function AdminBlogNew() {
  return <BlogEditorPage blogId={null} />;
}
