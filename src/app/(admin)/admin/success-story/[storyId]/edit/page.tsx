import type { Metadata } from "next";
import { StoryEditorPage } from "@/components/admin/stories/story-editor";

export const metadata: Metadata = { title: "Edit Story · IDEEZA Super Admin" };

/** Success Story › Edit Story (Figma Super Admin V2 › Success Story › Story edit). */
export default async function AdminSuccessStoryEdit({ params }: { params: Promise<{ storyId: string }> }) {
  const { storyId } = await params;
  return <StoryEditorPage storyId={decodeURIComponent(storyId)} />;
}
