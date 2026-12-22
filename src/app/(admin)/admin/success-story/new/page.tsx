import type { Metadata } from "next";
import { StoryEditorPage } from "@/components/admin/stories/story-editor";

export const metadata: Metadata = { title: "Create New Story · IDEEZA Super Admin" };

/** Success Story › Create New Story (Figma Super Admin V2 › Success Story › New Story Create). */
export default function AdminSuccessStoryNew() {
  return <StoryEditorPage storyId={null} />;
}
