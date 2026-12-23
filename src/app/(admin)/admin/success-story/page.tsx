import type { Metadata } from "next";
import { StoriesPage } from "@/components/admin/stories/stories-page";

export const metadata: Metadata = { title: "Success Story · IDEEZA Super Admin" };

/** Success Story › Manage Stories (Figma Super Admin V2 › Success Story). */
export default function AdminSuccessStory() {
  return <StoriesPage />;
}
