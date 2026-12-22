import type { Metadata } from "next";
import { BlogPage } from "@/components/admin/blog/blog-page";

export const metadata: Metadata = { title: "Blog · IDEEZA Super Admin" };

/** Blog (Figma Super Admin V2 › Blog): every blog sent to IDEEZA and written by the team. */
export default function AdminBlog() {
  return <BlogPage />;
}
